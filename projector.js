// projector.js: the projector behind the visitors.
//
// It's a three.js SpotLight with an image attached (light.map). The light
// carries the image onto the wall, so anything standing in the beam blocks
// part of it and leaves a shadow: exactly what happens in the real exhibit.
//
// The image is a normal 2D <canvas> (16:9, like a real projector). Draw on
// `projector.ctx` like any canvas, then call `projector.update()` so three.js
// picks up the change.
import * as THREE from "three";

// It's on the floor at the back of the room, tilted up at the wall. Being low
// means whole bodies (feet to head) land on the wall, and being far back keeps
// the tilt small so the image isn't stretched much.
//
// Shadow size is real physics: the closer someone is to the projector, the
// bigger their shadow. Move the visitors (z in main.js) to change it.
const POSITION = new THREE.Vector3(0, 0.25, 10);
const AIM = new THREE.Vector3(0, 2.05, 0); // centre of the picture on the wall

// The projected picture: how tall it is on the wall (metres) and its shape.
// The wall is 8 x 4.5m, so this fills most of it.
const PICTURE_HEIGHT = 4.0;
const ASPECT = 16 / 9;

// A spotlight's beam is always round, and three.js lights any part of the beam
// outside the picture plain white. This one-line change makes it give NO light
// outside the picture instead, so we get a clean rectangle like a projector.
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(
  "inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color",
  "inSpotLightMap ? directLight.color * spotColor.rgb : vec3( 0.0 )",
);

export class Projector {
  constructor(scene) {
    // The image being projected
    this.canvas = document.createElement("canvas");
    this.canvas.width = 1600;
    this.canvas.height = 900;
    this.ctx = this.canvas.getContext("2d");
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;

    // Work out the beam angles from the picture size.
    // halfHeight: angle from the centre of the beam to the top of the picture.
    // The round beam has to reach the picture's corners, which are further out.
    const distance = POSITION.distanceTo(AIM);
    const halfHeight = Math.atan(PICTURE_HEIGHT / 2 / distance);
    const toCorner = Math.atan(Math.hypot(1, ASPECT) * Math.tan(halfHeight));

    // The light itself
    const light = new THREE.SpotLight(0xffffff, 6);
    light.position.copy(POSITION);
    light.target.position.copy(AIM);
    light.angle = toCorner; // the round beam, just big enough for the corners
    light.penumbra = 0; // hard edge, like a projector
    light.decay = 0; // brightness doesn't fade with distance
    light.map = this.texture; // <- this is what makes it a projector
    light.castShadow = true;
    // The shadow map's shape sets the picture's shape (16:9),
    // and focus shrinks it from the round beam down to the picture
    light.shadow.mapSize.set(2048, 1152);
    light.shadow.focus = halfHeight / toCorner;
    light.shadow.bias = -0.0004; // stops stripy artefacts on the wall
    scene.add(light, light.target);
    this.light = light;
    this.position = POSITION;

    // A simple box so you can see where the projector is in the room
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.15, 0.35),
      new THREE.MeshStandardMaterial({ color: 0x333338 }),
    );
    body.position.copy(POSITION).add(new THREE.Vector3(0, 0, 0.2));
    scene.add(body);

    addTrackingCamera(scene);
  }

  get width() { return this.canvas.width; }
  get height() { return this.canvas.height; }

  // Where something in the room lands in the projected picture, i.e. where
  // its shadow falls. Returns { x, y } as 0-1 across / down the picture.
  // (Uses the same camera three.js uses to aim the picture, so it matches.)
  pictureSpot(point) {
    const p = new THREE.Vector3(point.x, point.y, point.z).project(this.light.shadow.camera);
    return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 };
  }

  // The opposite: a spot in the picture (0-1 across / down) to the point on
  // the wall (z = 0) where it lands
  wallPoint(x, y) {
    const cam = this.light.shadow.camera;
    const dir = new THREE.Vector3(x * 2 - 1, 1 - y * 2, 0.5).unproject(cam).sub(POSITION);
    return POSITION.clone().addScaledVector(dir, -POSITION.z / dir.z);
  }

  // Call after drawing on ctx
  update() {
    this.texture.needsUpdate = true;
  }
}

// The tracking camera: a depth camera (like a Kinect) on a small stand beside
// the projector, facing the wall. In the real exhibit this is what sees the
// visitors' bodies and hands. In this prototype the tracking is simulated, so
// it's only here to show where the hardware would go. It doesn't block the
// projector's light (nothing here casts a shadow).
function addTrackingCamera(scene) {
  const camera = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2a30 });

  // The stand: a thin pole from the floor
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.5), dark);
  pole.position.y = 0.25;
  camera.add(pole);

  // The camera body: a long, low bar
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.07, 0.07), dark);
  bar.position.y = 0.535;
  camera.add(bar);

  // Three lenses on the front (facing the wall): infrared emitter, colour
  // camera, infrared (depth) camera
  const lens = new THREE.MeshBasicMaterial({ color: 0x111827 });
  for (const x of [-0.09, 0.02, 0.09]) {
    const l = new THREE.Mesh(new THREE.CircleGeometry(0.014, 16), lens);
    l.position.set(x, 0.535, -0.036);
    l.rotation.y = Math.PI; // face the wall
    camera.add(l);
  }
  // A small red light, so it reads as "on"
  const led = new THREE.Mesh(new THREE.CircleGeometry(0.006, 12), new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
  led.position.set(-0.045, 0.535, -0.036);
  led.rotation.y = Math.PI;
  camera.add(led);

  // Beside the projector, at the back of the room
  camera.position.set(POSITION.x + 0.45, 0, POSITION.z);
  camera.traverse((m) => { m.castShadow = false; m.receiveShadow = false; });
  scene.add(camera);
}
