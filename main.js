// Entry point: builds the scene from the pieces in src/, hooks up the buttons,
// and runs the animation loop. Numbers to tweak live in src/config.js.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { FIGURES } from "./src/config.js";
import { Room } from "./src/Room.js";
import { Projector } from "./src/Projector.js";
import { Figure } from "./src/Figure.js";
import { WallProjection } from "./src/WallProjection.js";
import { CameraDirector } from "./src/CameraDirector.js";
import { Visit } from "./src/Visit.js";

const params = new URLSearchParams(location.search);
if (params.has("clean")) document.body.classList.add("clean");

// ---------------------------------------------------------------------------
// Renderer, scene, camera
// ---------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0b10);
// Dim room light, so the projector is the main light source
scene.add(new THREE.HemisphereLight(0x8890aa, 0x202028, 0.35));

const camera = new THREE.PerspectiveCamera(
  45,
  window.innerWidth / window.innerHeight,
  0.1,
  100,
);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

// ---------------------------------------------------------------------------
// The exhibit
// ---------------------------------------------------------------------------
const room = new Room(scene, renderer);
const projector = new Projector(scene);
const [projection, ...figures] = await Promise.all([
  WallProjection.load(),
  ...FIGURES.map((config) => Figure.load(scene, config)),
]);
const visit = new Visit(figures, projection, projector);
const director = new CameraDirector(camera, controls);

// Tape on the floor around every spot a figure can stand: where they stop
// after walking in, and under each bubble
room.addStandingArea(
  figures.flatMap((f) => [
    f.spotX,
    ...projection.bubbles.map((b) => visit.standX(b, f)),
  ]),
  figures.map((f) => f.z),
);

// ---------------------------------------------------------------------------
// Buttons
// ---------------------------------------------------------------------------
document
  .querySelectorAll("[data-view]")
  .forEach((btn) =>
    btn.addEventListener("click", () => director.goTo(btn.dataset.view)),
  );
document.getElementById("replay").addEventListener("click", () => visit.reset());
const barrageBtn = document.getElementById("barrage");
barrageBtn.addEventListener("click", () => {
  const { barrage } = projection;
  barrage.setOn(!barrage.on);
  barrageBtn.textContent = barrage.on ? "Stop barrage" : "Barrage";
});
document.getElementById("helpers").addEventListener("change", (e) => {
  projector.coneHelper.visible = e.target.checked;
});
director.goTo(params.get("view") || "wide", true);

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------------------------------------------------------------------------
// Loop
// ---------------------------------------------------------------------------
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = clock.getDelta(); // must come first, or dt is always ~0
  const t = clock.elapsedTime;

  director.update();
  visit.update(t, dt);

  projection.update(t, dt);
  projection.draw(projector.ctx, projector.width, projector.height, t);
  projector.refresh();

  controls.update();
  renderer.render(scene, camera);
});
