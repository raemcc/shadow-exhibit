// A visitor: a hand-drawn figure on a flat plane (a "cardboard cutout").
// It walks in from the side flipping through its walk frames, stops, pauses,
// then plays its reach frames once and holds the last one.
// If the PNGs in assets/figures/ are missing, a placeholder is drawn instead.
import * as THREE from "three";
import {
  FIGURE_COLOR,
  WALK_SPEED,
  REACH_DELAY,
  FRAME_RATE,
} from "./config.js";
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
    this.startX = config.startX;
    this.targetX = config.x;
    this.walkFrames = walkFrames;
    this.reachFrames = reachFrames;
    this.arrivedAt = null; // time it reached its spot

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
  }

  // Send the figure back to the start to walk in again
  reset() {
    this.mesh.position.x = this.startX;
    this.arrivedAt = null;
  }

  update(t, dt) {
    const pos = this.mesh.position;
    if (pos.x < this.targetX) {
      // Walking
      pos.x = Math.min(this.targetX, pos.x + WALK_SPEED * dt);
      this.showFrame(this.walkFrames[Math.floor(t * FRAME_RATE) % this.walkFrames.length]);
      return;
    }
    // Arrived: pause, then play the reach frames once and hold the last
    if (this.arrivedAt === null) this.arrivedAt = t;
    const k = Math.floor((t - this.arrivedAt - REACH_DELAY) * FRAME_RATE);
    this.showFrame(
      k < 0 || !this.reachFrames.length
        ? this.walkFrames[0]
        : this.reachFrames[Math.min(k, this.reachFrames.length - 1)],
    );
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
