// Moves the camera between the preset views in config.js, with a smooth glide.
import * as THREE from "three";
import { VIEWS } from "./config.js";

export class CameraDirector {
  constructor(camera, controls) {
    this.camera = camera;
    this.controls = controls;
    this.tween = null;
  }

  goTo(name, instant = false) {
    const v = VIEWS[name];
    const to = {
      pos: new THREE.Vector3(...v.pos),
      look: new THREE.Vector3(...v.look),
    };
    if (instant) {
      this.camera.position.copy(to.pos);
      this.controls.target.copy(to.look);
      this.tween = null;
      return;
    }
    this.tween = {
      from: {
        pos: this.camera.position.clone(),
        look: this.controls.target.clone(),
      },
      to,
      t: 0,
    };
  }

  // Call every frame
  update() {
    const tw = this.tween;
    if (!tw) return;
    tw.t = Math.min(1, tw.t + 0.02);
    const k = tw.t * tw.t * (3 - 2 * tw.t); // ease in-out
    this.camera.position.lerpVectors(tw.from.pos, tw.to.pos, k);
    this.controls.target.lerpVectors(tw.from.look, tw.to.look, k);
    if (tw.t >= 1) this.tween = null;
  }
}
