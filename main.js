// main.js: sets up three.js and runs the animation loop.
// Everything else (room, projector, visitors, story) lives in its own file.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { buildRoom } from "./room.js";
import { Projector } from "./projector.js";
import { Figure } from "./figure.js";
import { Wall } from "./wall.js";
import { playStory, SPOTS } from "./story.js";
import { time } from "./time.js";
import { setupUI } from "./ui.js";

// 1. Renderer: draws the 3D scene into a <canvas> on the page
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; // needed for the visitors' shadows
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

// 2. Scene: the container everything gets added to
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0b0f);

// 3. Camera: looking into the open front of the room, far enough back to see
// the whole wall and the visitors, like the storyboard
const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 2.4, 13);

// Drag to look around while we build (we'll swap this for fixed shots later)
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1.9, 0);
controls.update();

// 4. A very dim light so the room isn't pitch black outside the beam
scene.add(new THREE.AmbientLight(0xffffff, 0.12));

// 5. The room and the projector
buildRoom(scene);
const projector = new Projector(scene);

// The wall: the priority bubbles, drawn into the projector's picture
const wall = new Wall(projector);
await wall.load();

// 6. The visitors, starting in the dark at the left (positions are in story.js).
// Standing about halfway between the wall and the projector makes their
// shadows roughly twice their height: about 3/4 of the wall for the parent.
const parent = new Figure(scene, { name: "parent", height: 1.75, ...SPOTS.parent.start });
const child = new Figure(scene, { name: "child", height: 1.35, reachPose: "onearm", ...SPOTS.child.start });
await parent.load({ walk: 6, reach: 8, reachup: 8 });
await child.load({ walk: 6, onearm: 8, reachup: 8 });
parent.stand();
child.stand();

// 7. Controls (ui.js), then run the story (story.js)
setupUI(wall);
playStory({ wall, parent, child });
window.debug = { parent, child, projector, wall }; // handy in the browser console

// Keep the picture the right shape when the window is resized
addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// 8. The loop: runs about 60 times a second, moves things on, redraws the scene
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1); // seconds since the last frame

  // Normally one step per frame. When skipping ahead to a beat, take lots of
  // normal-sized steps per frame, so everything plays out the same, just faster.
  for (let step = 0; step < time.scale; step++) tick(dt);

  // Draw every frame, even while skipping: drawing is also what keeps the
  // projector's maths up to date (and the black screen covers it anyway)
  renderer.render(scene, camera);
});

// One step of the exhibit: track hands, update the wall and the visitors
function tick(dt) {
  // "Tracking": where each visitor's hands are, turned into where their
  // shadows land on the wall. The wall uses this to light up bubbles.
  const hands = [];
  for (const figure of [parent, child]) {
    for (const hand of figure.hands()) {
      hands.push({ who: figure.name, ...projector.pictureSpot(hand) });
    }
  }
  // Is a spot on the wall in anyone's shadow? (used to block distractions)
  const inShadow = (x, y) => {
    const spot = projector.wallPoint(x, y);
    return parent.shades(projector.position, spot) || child.shades(projector.position, spot);
  };
  wall.update(dt, hands, inShadow);
  parent.update(dt);
  child.update(dt);
}
