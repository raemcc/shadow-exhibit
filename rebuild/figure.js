// figure.js: one visitor (the parent or the child).
//
// Each visitor is a flat, upright rectangle (a "cutout") showing one of your
// drawn frames. Swapping the frame several times a second makes it a flipbook.
//
// Each frame is used twice:
//  - a slightly thicker ROYAL BLUE version is what we see
//    (your black lines would vanish in a dark room)
//  - a THICKENED version is only used for the shadow. The drawings are thin
//    sticks, but real people have bodies, so their shadows need to be chunkier.
import * as THREE from "three";
import { loadImage, recolour, thicken } from "./images.js";
import { speechBubble } from "./speech.js";

const FPS = 8; // flipbook frames per second
// Idle: when holding still, sway slowly between the held frame and the
// nearest one that looks different, and "breathe" (a tiny up-and-down)
const IDLE = { swayEvery: 0.6, breathe: 0.012, breatheSpeed: 1.8 };

// Which hands count for hit detection in each pose. The hands are found from
// the drawing itself (see findHands). Viewed from behind, the arm on the left
// of the image is their left arm.
const HANDS = { reach: ["left"], onearm: ["right"], reachup: ["left", "right"] };
const SHADOW_THICKNESS = 14; // how much fatter the shadow is than the drawing (pixels)
const LOOK_THICKNESS = 4; // how much fatter the visible figure is than your lines (pixels)
const COLOUR = "#4169e1"; // royal blue

// e.g. framePaths("parent", "walk", 6) -> [".../parent-walk-01.png", ... "-06.png"]
const framePaths = (name, pose, count) =>
  Array.from({ length: count }, (_, i) =>
    `../assets/figures/${name}-${pose}-${String(i + 1).padStart(2, "0")}.png`);

export class Figure {
  // name: "parent" or "child". height: in metres. x, z: where they stand.
  // reachPose: which drawn pose is their one-handed reach
  //   (the parent's "reach" raises their left arm, the child's "onearm" their right)
  constructor(scene, { name, height, x, z, reachPose = "reach" }) {
    this.name = name;
    this.height = height;
    this.reachPose = reachPose;
    this.poses = {}; // filled in by load(): { walk: [frames], reach: [frames] }
    this.pose = null;
    this.frame = 0;
    this.loop = true;
    this.direction = 1; // 1 = forwards through the frames, -1 = backwards
    this.clock = 0;
    this.walk = null; // when walking somewhere: { x, z, speed, done }
    this.idleClock = 0;
    this.idleOther = false; // showing the sway frame instead of the held one
    this.breathePhase = Math.random() * Math.PI * 2;

    // The cutout. Its size is set once the first image has loaded.
    this.material = new THREE.MeshBasicMaterial({
      transparent: true,
      alphaTest: 0.5, // see-through where the drawing is see-through
      side: THREE.DoubleSide,
    });
    // A second material that tells the light which parts block it (the shadow shape)
    this.shadowMaterial = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.material);
    this.mesh.customDepthMaterial = this.shadowMaterial;
    this.mesh.castShadow = true;
    this.mesh.position.set(x, 0, z);
    scene.add(this.mesh);
    this.scene = scene;
    this.bubble = null; // speech bubble, when they're talking
  }

  // Say something: a speech bubble above their head for a few seconds
  say(text, seconds = 2.5) {
    if (this.bubble) this.scene.remove(this.bubble);
    const bubble = speechBubble(text);
    this.bubble = bubble;
    this.scene.add(bubble);
    setTimeout(() => {
      this.scene.remove(bubble);
      if (this.bubble === bubble) this.bubble = null;
    }, seconds * 1000);
  }

  // Load all the frames for each pose. poses: { walk: 6, reach: 8 }
  async load(poses) {
    for (const [pose, count] of Object.entries(poses)) {
      const images = await Promise.all(framePaths(this.name, pose, count).map(loadImage));
      this.poses[pose] = images.map((img) => {
        const shadow = thicken(img, SHADOW_THICKNESS);
        return {
          look: toTexture(recolour(thicken(img, LOOK_THICKNESS), COLOUR)),
          shadow: toTexture(shadow),
          shadowShape: shapeOf(shadow), // for working out what the shadow blocks
          signature: signatureOf(img), // to tell which frames look the same
          hands: findHands(img, HANDS[pose] ?? []),
        };
      });
    }
    // Size the cutout from the first image, keeping the drawing's proportions.
    // Feet at the bottom of the image, so lift the plane by half its height.
    const first = Object.values(this.poses)[0][0].look.image;
    const width = this.height * (first.width / first.height);
    this.mesh.scale.set(width, this.height, 1);
    this.mesh.position.y = this.height / 2;
    this.time = 0;
  }

  // Start a pose.
  //   loop: true repeats it (walking). false plays once and holds the end frame.
  //   reverse: true plays it backwards, e.g. the reach backwards = arm going down.
  play(pose, { loop = true, reverse = false } = {}) {
    const count = this.poses[pose].length;
    this.pose = pose;
    this.loop = loop;
    this.direction = reverse ? -1 : 1;
    this.frame = reverse ? count - 1 : 0;
    this.clock = 0;
    this.idleClock = 0;
    this.idleOther = false;
    this.showFrame();
  }

  // Reaching, so the story reads nicely.
  //   reachUp()                     one arm (their reachPose)
  //   reachUp({ bothHands: true })  both arms up
  //   reachDown()                   plays whichever reach it was backwards
  reachUp({ bothHands = false } = {}) {
    this.play(bothHands ? "reachup" : this.reachPose, { loop: false });
  }
  reachDown() {
    this.play(this.pose, { loop: false, reverse: true });
  }

  // Where this figure's raised hands are right now, as 3D points in the room.
  // The projector turns these into "where does the hand's shadow land".
  hands() {
    if (!this.pose) return [];
    // Only count hands once the arm is at least halfway up
    const frames = this.poses[this.pose];
    if (this.frame < frames.length / 2) return [];
    const { hands } = frames[this.frame];
    const { x, z } = this.mesh.position;
    const { x: width, y: height } = this.mesh.scale;
    // hand.x / hand.y are 0-1 across / down the image
    return hands.map((hand) => ({
      x: x + (hand.x - 0.5) * width,
      y: (1 - hand.y) * height,
      z,
    }));
  }

  // Stand still, arms down (the first reach frame is a neutral standing pose)
  stand() {
    this.play(this.reachPose, { loop: false });
    this.direction = 0; // don't move through the frames
  }

  // Put them somewhere instantly (used at the start)
  placeAt(x, z) {
    this.mesh.position.x = x;
    this.mesh.position.z = z;
  }

  // Walk to a spot on the floor at `speed` metres per second.
  // Returns a promise, so the story can `await` it: the next line of the story
  // only runs once they've arrived.
  //   shuffle: true moves them without the walk animation (keeps their arms up)
  walkTo(x, z, { speed = 1, shuffle = false } = {}) {
    if (!shuffle) this.play("walk");
    return new Promise((done) => {
      this.walk = { x, z, speed, shuffle, done };
    });
  }

  // Called every frame by main.js. dt = seconds since the last frame.
  update(dt) {
    if (!this.pose) return;
    this.time += dt;
    this.moveTowardsTarget(dt);

    // Breathing: stretch very slightly taller and back, feet staying on the floor
    const h = this.height * (1 + IDLE.breathe * Math.sin(this.time * IDLE.breatheSpeed + this.breathePhase));
    this.mesh.scale.y = h;
    this.mesh.position.y = h / 2;
    // Keep the speech bubble above their head, nudged to their outer side
    // (parent right, child left) so it doesn't hide the middle of the wall
    if (this.bubble) {
      const { x, z } = this.mesh.position;
      const side = this.name === "parent" ? 0.6 : -0.6;
      this.bubble.position.set(x + side, this.height + 0.35, z);
    }
    // Holding a pose (finished reaching, or standing): sway instead
    if (this.isHolding()) {
      this.sway(dt);
      return;
    }

    this.clock += dt;
    if (this.clock < 1 / FPS) return;
    this.clock = 0;

    const count = this.poses[this.pose].length;
    if (this.loop) {
      this.frame = (this.frame + 1) % count; // wrap round to the start
    } else {
      // step forwards or backwards, stopping at either end
      this.frame = Math.min(Math.max(this.frame + this.direction, 0), count - 1);
    }
    this.showFrame();
  }

  // Is a spot on the wall in this figure's shadow?
  // Draws a line from the projector to the spot on the wall and checks if it
  // passes through the body on the way, using the same shape that casts the
  // shadow. This is how the distractions know they've been blocked.
  shades(projectorPos, wallSpot) {
    if (!this.pose) return false;
    const { x, z } = this.mesh.position;
    const { x: width, y: height } = this.mesh.scale;

    // How far along the line (0 = projector, 1 = wall) the figure's plane is
    const t = (projectorPos.z - z) / (projectorPos.z - wallSpot.z);
    if (t <= 0 || t >= 1) return false;
    const px = projectorPos.x + (wallSpot.x - projectorPos.x) * t;
    const py = projectorPos.y + (wallSpot.y - projectorPos.y) * t;

    // Where that is on the drawing (0-1 across / down), and is it drawn there?
    const u = (px - x) / width + 0.5;
    const v = 1 - py / height;
    if (u < 0 || u > 1 || v < 0 || v > 1) return false;
    const shape = this.poses[this.pose][this.frame].shadowShape;
    return shape.data[Math.floor(v * shape.h) * shape.w + Math.floor(u * shape.w)] > 0;
  }

  // If walking somewhere, step a little closer each frame
  moveTowardsTarget(dt) {
    if (!this.walk) return;
    const pos = this.mesh.position;
    const dx = this.walk.x - pos.x;
    const dz = this.walk.z - pos.z;
    const left = Math.hypot(dx, dz); // distance still to go
    const step = this.walk.speed * dt; // distance covered this frame

    if (left <= step) {
      // Arrived: snap to the spot, stand still, and tell the story we're there
      pos.x = this.walk.x;
      pos.z = this.walk.z;
      const { done, shuffle } = this.walk;
      this.walk = null;
      if (!shuffle) this.stand(); // after a proper walk, stand still
      done();
    } else {
      pos.x += (dx / left) * step;
      pos.z += (dz / left) * step;
    }
  }

  // Finished a play-once pose and now holding its end frame?
  isHolding() {
    if (this.loop) return false;
    const last = this.poses[this.pose].length - 1;
    return this.direction === 0 ||
      (this.direction === 1 && this.frame === last) ||
      (this.direction === -1 && this.frame === 0);
  }

  // Idle sway: every so often, swap between the held frame and the nearest
  // frame (going back into the pose) that actually looks different
  sway(dt) {
    this.idleClock += dt;
    if (this.idleClock < IDLE.swayEvery) return;
    this.idleClock = 0;
    this.idleOther = !this.idleOther;
    const frames = this.poses[this.pose];
    const held = this.frame;
    let other = held;
    if (this.idleOther) {
      const step = held === 0 ? 1 : -1;
      for (let i = held + step; i >= 0 && i < frames.length; i += step) {
        if (frames[i].signature !== frames[held].signature) { other = i; break; }
      }
    }
    this.showFrame(other);
  }

  showFrame(index = this.frame) {
    const f = this.poses[this.pose][index];
    this.material.map = f.look;
    this.shadowMaterial.map = f.shadow;
    this.material.needsUpdate = this.shadowMaterial.needsUpdate = true;
  }
}

// Find the hands in a drawing: the furthest-left and/or furthest-right drawn
// pixel in the top part of the image (raised arms stick out further than
// anything else up there). Returns positions as 0-1 across / down the image.
function findHands(img, which) {
  if (which.length === 0) return [];
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext("2d");
  ctx.drawImage(img, 0, 0);
  const { data } = ctx.getImageData(0, 0, c.width, c.height);

  const top = Math.round(c.height * 0.45); // only look in the upper body
  let left = null;
  let right = null;
  for (let y = 0; y < top; y++) {
    for (let x = 0; x < c.width; x++) {
      if (data[(y * c.width + x) * 4 + 3] < 128) continue; // see-through pixel
      if (!left || x < left.x) left = { x, y };
      if (!right || x > right.x) right = { x, y };
    }
  }
  const found = { left, right };
  return which.map((side) => ({
    x: found[side].x / c.width,
    y: found[side].y / c.height,
  }));
}

// A small see-through / solid map of a drawing (1 = drawn, 0 = empty),
// shrunk to a quarter size to keep it light. Used by shades().
function shapeOf(canvas) {
  const w = Math.round(canvas.width / 4);
  const h = Math.round(canvas.height / 4);
  const small = document.createElement("canvas");
  small.width = w;
  small.height = h;
  const ctx = small.getContext("2d");
  ctx.drawImage(canvas, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const solid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) solid[i] = data[i * 4 + 3] > 100 ? 1 : 0;
  return { w, h, data: solid };
}

// A quick fingerprint of a drawing: how many pixels are drawn in each strip.
// Two frames with the same fingerprint look the same.
function signatureOf(img) {
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext("2d");
  ctx.drawImage(img, 0, 0, 32, 32);
  const { data } = ctx.getImageData(0, 0, 32, 32);
  let sig = "";
  for (let i = 3; i < data.length; i += 4 * 8) sig += data[i] > 100 ? "1" : "0";
  return sig;
}

function toTexture(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
