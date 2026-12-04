import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

// ---------------------------------------------------------------------------
// Layout (metres). The projection wall sits at z = 0, visitors stand in front
// of it, and the projector is behind them, so their bodies block the light.
// ---------------------------------------------------------------------------
const WALL = { width: 8, height: 4.5 };
const PROJECTOR_POS = new THREE.Vector3(0, 0.8, 7.5);
const PROJECTOR_AIM = new THREE.Vector3(0, 1.9, 0);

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

if (new URLSearchParams(location.search).has("clean"))
  document.body.classList.add("clean");

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0b10);

const camera = new THREE.PerspectiveCamera(
  45,
  window.innerWidth / window.innerHeight,
  0.1,
  100,
);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

// Dim room light, so the projector is the main light source
scene.add(new THREE.HemisphereLight(0x8890aa, 0x202028, 0.35));

// ---------------------------------------------------------------------------
// Room
// ---------------------------------------------------------------------------
const roomMat = new THREE.MeshStandardMaterial({
  color: 0x3a3a44,
  roughness: 0.9,
});

const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), roomMat);
floor.rotation.x = -Math.PI / 2;
floor.position.z = 5;
floor.receiveShadow = true;
scene.add(floor);

const wall = new THREE.Mesh(
  new THREE.PlaneGeometry(WALL.width, WALL.height),
  new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }),
);
wall.position.set(0, WALL.height / 2, 0);
wall.receiveShadow = true;
scene.add(wall);

// Darker surround around the projection wall
const surround = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), roomMat);
surround.position.set(0, 3, -0.01);
scene.add(surround);

// ---------------------------------------------------------------------------
// Projector: a SpotLight whose .map projects the canvas below onto the wall.
// Anything standing in the beam blocks the image, exactly like the real thing.
// ---------------------------------------------------------------------------
const projCanvas = document.createElement("canvas");
projCanvas.width = projCanvas.height = 1024;
const pctx = projCanvas.getContext("2d");
const projTexture = new THREE.CanvasTexture(projCanvas);
projTexture.colorSpace = THREE.SRGBColorSpace;

const projector = new THREE.SpotLight(0xffffff, 6);
projector.position.copy(PROJECTOR_POS);
projector.target.position.copy(PROJECTOR_AIM);
projector.angle = 0.62;
projector.penumbra = 0.05;
projector.decay = 0;
projector.map = projTexture;
projector.castShadow = true;
projector.shadow.mapSize.set(2048, 2048);
projector.shadow.bias = -0.0004;
projector.shadow.camera.near = 1;
projector.shadow.camera.far = 20;
scene.add(projector, projector.target);

const coneHelper = new THREE.SpotLightHelper(projector, 0xffcc66);
coneHelper.visible = false;
scene.add(coneHelper);

// Projector and tracking camera hardware (simple blocks for now)
const hardwareMat = new THREE.MeshStandardMaterial({
  color: 0x222228,
  roughness: 0.5,
});
const projBox = new THREE.Mesh(
  new THREE.BoxGeometry(0.4, 0.15, 0.35),
  hardwareMat,
);
projBox.position.copy(PROJECTOR_POS).add(new THREE.Vector3(0, 0, 0.2));
const lens = new THREE.Mesh(
  new THREE.CylinderGeometry(0.05, 0.05, 0.06, 24),
  new THREE.MeshStandardMaterial({ color: 0x99bbff, emissive: 0x335588 }),
);
lens.rotation.x = Math.PI / 2;
lens.position.copy(PROJECTOR_POS).add(new THREE.Vector3(0, 0, 0.02));
const trackingCam = new THREE.Mesh(
  new THREE.BoxGeometry(0.2, 0.08, 0.1),
  hardwareMat,
);
trackingCam.position.copy(PROJECTOR_POS).add(new THREE.Vector3(0.45, 0, 0.15));
// Ceiling mount pole
const pole = new THREE.Mesh(
  new THREE.CylinderGeometry(0.02, 0.02, 1.4, 8),
  hardwareMat,
);
pole.position.copy(PROJECTOR_POS).add(new THREE.Vector3(0, 0.77, 0.2));
for (const m of [projBox, trackingCam]) m.castShadow = false;
scene.add(projBox, lens, trackingCam, pole);

// ---------------------------------------------------------------------------
// Visitors: hand-drawn figures on flat planes ("cardboard cutouts").
// Put transparent PNGs in assets/figures/. Until then a placeholder is drawn.
// Each figure can have several frames to flip through, like a flipbook.
// ---------------------------------------------------------------------------
const FIGURES = [
  {
    name: "parent",
    height: 1.75,
    x: -0.7,
    z: 2,
    frames: ["assets/figures/parent.png"],
  },
  {
    name: "child",
    height: 1.35,
    x: 0.6,
    z: 2,
    frames: ["assets/figures/child.png"],
  },
];
const FRAME_RATE = 8; // flipbook frames per second

function placeholderTexture(isChild) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const g = c.getContext("2d");
  g.strokeStyle = "#111";
  g.lineWidth = 14;
  g.lineCap = "round";
  const head = isChild ? 52 : 44;
  g.beginPath();
  g.arc(128, 70, head, 0, Math.PI * 2);
  g.stroke(); // head
  g.beginPath();
  g.moveTo(128, 70 + head);
  g.lineTo(128, 330);
  g.stroke(); // body
  g.beginPath();
  g.moveTo(128, 180);
  g.lineTo(50, 270);
  g.stroke(); // arms
  g.beginPath();
  g.moveTo(128, 180);
  g.lineTo(206, 270);
  g.stroke();
  g.beginPath();
  g.moveTo(128, 330);
  g.lineTo(70, 500);
  g.stroke(); // legs
  g.beginPath();
  g.moveTo(128, 330);
  g.lineTo(186, 500);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const loader = new THREE.TextureLoader();
function loadTexture(path) {
  return new Promise((resolve) => {
    loader.load(
      path,
      (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        resolve(t);
      },
      undefined,
      () => resolve(null),
    );
  });
}

// Standing area on the floor: one taped rectangle around all the figures,
// so visitors know roughly where to stand but can still move around inside it.
const MARKER = { padding: 0.8, tape: 0.06, color: 0xf2c230 }; // metres; padding = space around the figures
function rectOutline(width, depth, tape) {
  const ox = width / 2,
    oz = depth / 2,
    ix = ox - tape,
    iz = oz - tape;
  const shape = new THREE.Shape([
    new THREE.Vector2(-ox, -oz),
    new THREE.Vector2(ox, -oz),
    new THREE.Vector2(ox, oz),
    new THREE.Vector2(-ox, oz),
  ]);
  shape.holes.push(
    new THREE.Path([
      new THREE.Vector2(-ix, -iz),
      new THREE.Vector2(-ix, iz),
      new THREE.Vector2(ix, iz),
      new THREE.Vector2(ix, -iz),
    ]),
  );
  return new THREE.ShapeGeometry(shape);
}
{
  const xs = FIGURES.map((f) => f.x),
    zs = FIGURES.map((f) => f.z);
  const minX = Math.min(...xs) - MARKER.padding,
    maxX = Math.max(...xs) + MARKER.padding;
  const minZ = Math.min(...zs) - MARKER.padding,
    maxZ = Math.max(...zs) + MARKER.padding;
  const marker = new THREE.Mesh(
    rectOutline(maxX - minX, maxZ - minZ, MARKER.tape),
    new THREE.MeshStandardMaterial({ color: MARKER.color, roughness: 0.8 }),
  );
  marker.rotation.x = -Math.PI / 2;
  marker.position.set((minX + maxX) / 2, 0.002, (minZ + maxZ) / 2); // just above the floor to avoid flicker
  marker.receiveShadow = true;
  scene.add(marker);
}

const figures = [];
for (const f of FIGURES) {
  const loaded = (await Promise.all(f.frames.map(loadTexture))).filter(Boolean);
  const textures = loaded.length
    ? loaded
    : [placeholderTexture(f.name === "child")];
  const img = textures[0].image;
  const aspect = img.width / img.height;

  const mat = new THREE.MeshStandardMaterial({
    map: textures[0],
    alphaTest: 0.5,
    transparent: true,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(f.height * aspect, f.height),
    mat,
  );
  mesh.position.set(f.x, f.height / 2, f.z);
  mesh.castShadow = true;
  // Makes the shadow follow the drawing's outline instead of the whole rectangle
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: textures[0],
    alphaTest: 0.5,
  });
  scene.add(mesh);
  figures.push({ mesh, textures, mat });
}

// ---------------------------------------------------------------------------
// Projected content: priority bubbles drawn into the projector canvas.
// Colour key from the storyboard: blue = hovered, green = chosen, red = threat.
// ---------------------------------------------------------------------------
const COLOURS = {
  idle: "#e9e4ff",
  hovered: "#5aa9ff",
  chosen: "#5fd37a",
  threat: "#ff6a55",
};

const bubbles = ["Friends", "Family", "Sleep", "Music", "Hobby"].map(
  (label, i) => ({
    label,
    state: "idle",
    x: 0.22 + i * 0.135,
    y: 0.42 + (i % 2) * 0.16,
    r: 0.065,
    phase: i * 1.7,
  }),
);

function drawProjection(t) {
  const W = projCanvas.width,
    H = projCanvas.height;
  // Background projected light (dim blue), so shadows read clearly on the wall
  pctx.fillStyle = "#4a5578";
  pctx.fillRect(0, 0, W, H);

  for (const b of bubbles) {
    const x = (b.x + Math.sin(t * 0.3 + b.phase) * 0.03) * W;
    const y = (b.y + Math.cos(t * 0.25 + b.phase) * 0.03) * H;
    const r = b.r * W;
    pctx.beginPath();
    pctx.arc(x, y, r, 0, Math.PI * 2);
    pctx.fillStyle = COLOURS[b.state];
    pctx.fill();
    pctx.fillStyle = "#1b1b2a";
    pctx.font = `bold ${Math.round(r * 0.38)}px system-ui, sans-serif`;
    pctx.textAlign = "center";
    pctx.textBaseline = "middle";
    pctx.fillText(b.label, x, y);
  }
  projTexture.needsUpdate = true;
}

// ---------------------------------------------------------------------------
// Camera views (use these as shots when screen recording)
// ---------------------------------------------------------------------------
const VIEWS = {
  wide: { pos: [7.5, 4.5, 9], look: [0, 1.5, 2] },
  visitor: { pos: [0.3, 1.7, 7.2], look: [0, 1.6, 0] },
  wall: { pos: [0, 2.2, 3.8], look: [0, 2.2, 0] },
};
let tween = null;
function goTo(name, instant = false) {
  const v = VIEWS[name];
  const to = {
    pos: new THREE.Vector3(...v.pos),
    look: new THREE.Vector3(...v.look),
  };
  if (instant) {
    camera.position.copy(to.pos);
    controls.target.copy(to.look);
    return;
  }
  tween = {
    from: { pos: camera.position.clone(), look: controls.target.clone() },
    to,
    t: 0,
  };
}
document
  .querySelectorAll("[data-view]")
  .forEach((btn) =>
    btn.addEventListener("click", () => goTo(btn.dataset.view)),
  );
document.getElementById("helpers").addEventListener("change", (e) => {
  coneHelper.visible = e.target.checked;
});
goTo(new URLSearchParams(location.search).get("view") || "wide", true);

// ---------------------------------------------------------------------------
// Loop
// ---------------------------------------------------------------------------
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const t = clock.getElapsedTime();
  const dt = clock.getDelta();

  if (tween) {
    tween.t = Math.min(1, tween.t + 0.02);
    const k = tween.t * tween.t * (3 - 2 * tween.t); // ease in-out
    camera.position.lerpVectors(tween.from.pos, tween.to.pos, k);
    controls.target.lerpVectors(tween.from.look, tween.to.look, k);
    if (tween.t >= 1) tween = null;
  }

  // Flipbook: swap frames on each figure
  for (const f of figures) {
    if (f.textures.length > 1) {
      const tex = f.textures[Math.floor(t * FRAME_RATE) % f.textures.length];
      f.mat.map = tex;
      f.mesh.customDepthMaterial.map = tex;
    }
  }

  drawProjection(t);
  controls.update();
  renderer.render(scene, camera);
});
