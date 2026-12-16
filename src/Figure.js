// A visitor's body: a hand-drawn figure on a flat plane (a "cardboard cutout").
// It knows how to move, face the way it's going and play its flipbook
// animations. It does NOT decide what to do: that comes from its behaviours
// (src/behaviours.js), which the visit's states (src/Visit.js) run.
// If the PNGs in assets/figures/ are missing, a placeholder is drawn instead.
import * as THREE from "three";
import { FIGURE_COLOR, FRAME_RATE } from "./config.js";
import { loadTextures, placeholderTexture } from "./textures.js";

export class Figure {
  // Use this rather than `new Figure`, since the images load asynchronously
  static async load(scene, config) {
    const [walk, reach] = await Promise.all([
      loadTextures(config.frames),
      loadTextures(config.reach),
    ]);
    const walkFrames = walk.length
      ? walk
      : [placeholderTexture(config.name === "child")];
    return new Figure(scene, config, walkFrames, reach);
  }

  constructor(scene, config, walkFrames, reachFrames) {
    this.name = config.name;
    this.startX = config.startX; // where it walks in from
    this.spotX = config.x; // where it first stops in front of the wall
    this.side = config.side ?? 0; // offset so figures stand side by side, not on top of each other
    this.behaviour = config.behaviour; // { walking, interacting, choosing }
    this.hovering = null; // the bubble its shadow is touching, if any

    this.animations = {
      stand: [walkFrames[0]],
      walk: walkFrames,
      reach: reachFrames.length ? reachFrames : [walkFrames[0]],
    };

    const first = walkFrames[0];
    const aspect = first.image.width / first.image.height;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(config.height * aspect, config.height),
      figureMaterial(first),
    );
    this.mesh.position.set(config.startX, config.height / 2, config.z);
    this.mesh.castShadow = true;
    // Makes the shadow follow the drawing's outline instead of the whole rectangle
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: first,
      alphaTest: 0.5,
    });
    scene.add(this.mesh);

    this.reset(0);
  }

  get x() {
    return this.mesh.position.x;
  }
  get z() {
    return this.mesh.position.z;
  }

  // Back to the start, ready to walk in again
  reset(t) {
    this.mesh.position.x = this.startX;
    this.hovering = null;
    this.face(1);
    this.play("stand", t);
  }

  // 1 = facing right (as drawn), -1 = facing left
  face(direction) {
    this.mesh.scale.x = direction;
  }

  // Start an animation: "stand", "walk" or "reach".
  // loop: repeat forever. reverse: play backwards (e.g. reach backwards = lower the arm).
  // Asking for the looping animation that's already playing doesn't restart it.
  play(name, t, { loop = false, reverse = false } = {}) {
    const a = this.anim;
    if (a && loop && a.loop && a.name === name && a.reverse === reverse) return;
    this.anim = { name, frames: this.animations[name], start: t, loop, reverse };
    this.animationDone = false;
  }

  // Walk towards x. Returns true once there.
  walkTowards(x, speed, t, dt) {
    const dx = x - this.mesh.position.x;
    const step = speed * dt;
    if (Math.abs(dx) <= step) {
      this.mesh.position.x = x;
      if (this.anim.name === "walk") this.play("stand", t);
      return true;
    }
    this.mesh.position.x += Math.sign(dx) * step;
    this.face(Math.sign(dx));
    this.play("walk", t, { loop: true });
    return false;
  }

  // Call every frame: shows the right frame of the current animation
  update(t) {
    const { frames, start, loop, reverse } = this.anim;
    let k = Math.max(0, Math.floor((t - start) * FRAME_RATE));
    if (loop) k %= frames.length;
    else {
      this.animationDone = k >= frames.length - 1;
      k = Math.min(k, frames.length - 1);
    }
    this.showFrame(frames[reverse ? frames.length - 1 - k : k]);
  }

  showFrame(tex) {
    if (this.mesh.material.map === tex) return;
    this.mesh.material.map = tex;
    this.mesh.customDepthMaterial.map = tex;
  }
}

function figureMaterial(texture) {
  const mat = new THREE.MeshStandardMaterial({
    color: FIGURE_COLOR,
    // slight glow so the red stays bright in the dim room
    emissive: FIGURE_COLOR,
    emissiveIntensity: 0.35,
    map: texture,
    alphaTest: 0.5,
    transparent: true,
    side: THREE.DoubleSide,
  });
  // The drawings are black lines, and black times any colour stays black.
  // So use the PNG only for its shape (alpha) and take the colour from the material.
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      "#ifdef USE_MAP\n  diffuseColor.a *= texture2D( map, vMapUv ).a;\n#endif",
    );
  };
  return mat;
}
