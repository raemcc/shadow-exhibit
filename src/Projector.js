// The projector: a SpotLight whose .map projects a 2D canvas onto the wall.
// Anything standing in the beam blocks the image, exactly like the real thing.
// Draw on `projector.ctx`, then call `projector.refresh()`.
import * as THREE from "three";
import { PROJECTOR_POS, PROJECTOR_AIM } from "./config.js";

export class Projector {
  constructor(scene) {
    this.canvas = document.createElement("canvas");
    this.canvas.width = this.canvas.height = 1024;
    this.ctx = this.canvas.getContext("2d");
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;

    const light = new THREE.SpotLight(0xffffff, 6);
    light.position.copy(PROJECTOR_POS);
    light.target.position.copy(PROJECTOR_AIM);
    light.angle = 0.62;
    light.penumbra = 0.05;
    light.decay = 0;
    light.map = this.texture;
    light.castShadow = true;
    light.shadow.mapSize.set(2048, 2048);
    light.shadow.bias = -0.0004;
    light.shadow.camera.near = 1;
    light.shadow.camera.far = 20;
    scene.add(light, light.target);
    this.light = light;

    // Shows the light cone (toggled by the "Show light cone" checkbox)
    this.coneHelper = new THREE.SpotLightHelper(light, 0xffcc66);
    this.coneHelper.visible = false;
    scene.add(this.coneHelper);

    // A camera matching the beam, for working out where the image lands.
    // (three.js projects the spotlight's map the same way.)
    this.beam = new THREE.PerspectiveCamera(
      THREE.MathUtils.radToDeg(light.angle) * 2,
      1,
      0.1,
      50,
    );
    this.beam.position.copy(PROJECTOR_POS);
    this.beam.lookAt(PROJECTOR_AIM);
    this.beam.updateMatrixWorld();

    this.addHardware(scene);
  }

  // Where a point of the projected image lands on the wall (z = 0).
  // u, v: 0-1 across and down the image, as used for the bubbles.
  wallPoint(u, v) {
    const origin = this.beam.position;
    const dir = new THREE.Vector3(u * 2 - 1, 1 - v * 2, 0.5)
      .unproject(this.beam)
      .sub(origin)
      .normalize();
    return origin.clone().addScaledVector(dir, -origin.z / dir.z);
  }

  get width() {
    return this.canvas.width;
  }
  get height() {
    return this.canvas.height;
  }

  // Call after drawing on ctx, so the new image gets projected
  refresh() {
    this.texture.needsUpdate = true;
  }

  // Projector and tracking camera hardware (simple blocks for now)
  addHardware(scene) {
    const hardwareMat = new THREE.MeshStandardMaterial({
      color: 0x222228,
      roughness: 0.5,
    });
    const at = (x, y, z) => PROJECTOR_POS.clone().add(new THREE.Vector3(x, y, z));

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.15, 0.35),
      hardwareMat,
    );
    body.position.copy(at(0, 0, 0.2));

    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.06, 24),
      new THREE.MeshStandardMaterial({ color: 0x99bbff, emissive: 0x335588 }),
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.copy(at(0, 0, 0.02));

    const trackingCam = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.08, 0.1),
      hardwareMat,
    );
    trackingCam.position.copy(at(0.45, 0, 0.15));

    // Ceiling mount pole
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 1.4, 8),
      hardwareMat,
    );
    pole.position.copy(at(0, 0.77, 0.2));

    scene.add(body, lens, trackingCam, pole);
  }
}
