// The room: wooden floor, projection wall, dark surround, and the taped
// standing area on the floor.
import * as THREE from "three";
import { WALL, MARKER } from "./config.js";
import { woodTexture } from "./textures.js";

export class Room {
  constructor(scene, renderer, figureConfigs) {
    this.scene = scene;
    this.addFloor(renderer.capabilities.getMaxAnisotropy());
    this.addWall();
    this.addStandingArea(figureConfigs);
  }

  addFloor(maxAnisotropy) {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 12),
      new THREE.MeshStandardMaterial({
        map: woodTexture(maxAnisotropy),
        roughness: 0.7,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = 5;
    floor.receiveShadow = true;
    this.scene.add(floor);
  }

  addWall() {
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(WALL.width, WALL.height),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }),
    );
    wall.position.set(0, WALL.height / 2, 0);
    wall.receiveShadow = true;

    // Darker surround around the projection wall
    const surround = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 6),
      new THREE.MeshStandardMaterial({ color: 0x3a3a44, roughness: 0.9 }),
    );
    surround.position.set(0, 3, -0.01);

    this.scene.add(wall, surround);
  }

  // One taped rectangle around all the figures, so visitors know roughly
  // where to stand but can still move around inside it.
  addStandingArea(figureConfigs) {
    const xs = figureConfigs.map((f) => f.x);
    const zs = figureConfigs.map((f) => f.z);
    const minX = Math.min(...xs) - MARKER.padding;
    const maxX = Math.max(...xs) + MARKER.padding;
    const minZ = Math.min(...zs) - MARKER.padding;
    const maxZ = Math.max(...zs) + MARKER.padding;

    const marker = new THREE.Mesh(
      rectOutline(maxX - minX, maxZ - minZ, MARKER.tape),
      new THREE.MeshStandardMaterial({ color: MARKER.color, roughness: 0.8 }),
    );
    marker.rotation.x = -Math.PI / 2;
    marker.position.set((minX + maxX) / 2, 0.002, (minZ + maxZ) / 2); // just above the floor to avoid flicker
    marker.receiveShadow = true;
    this.scene.add(marker);
  }
}

// A flat rectangular outline (a rectangle with a rectangular hole in it)
function rectOutline(width, depth, tape) {
  const ox = width / 2;
  const oz = depth / 2;
  const ix = ox - tape;
  const iz = oz - tape;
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
