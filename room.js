// room.js: the exhibit room from the storyboard.
// A white projection wall at the far end, grey side walls, a wooden floor,
// and a grey wall behind the projector that's see-through from outside.
//
// Units are metres. The projection wall sits at z = 0 and the room runs
// towards the camera (positive z).
import * as THREE from "three";

export const ROOM = { width: 8, height: 4.5, depth: 11 };

export function buildRoom(scene) {
  const { width, height, depth } = ROOM;

  // One helper so every surface is made the same way.
  // receiveShadow = true means shadows can land on it.
  const surface = (w, h, colour) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ color: colour, roughness: 1 }),
    );
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };

  // Back wall: the projection surface. White so the projected image shows up.
  const wall = surface(width, height, 0xffffff);
  wall.position.set(0, height / 2, 0);

  // Floor: wooden boards. Lies flat, so rotate it 90 degrees to face up.
  // It glows very slightly (emissive) so the wood shows in the dim room.
  const wood = woodTexture();
  const floor = surface(width, depth, 0xffffff);
  floor.material.map = wood;
  floor.material.emissive.set(0xffffff);
  floor.material.emissiveMap = wood;
  floor.material.emissiveIntensity = 0.22;
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, depth / 2);

  // Side walls: grey, rotated to face into the room. Like the floor they
  // glow slightly so the grey shows in the dim room.
  const WALL_GREY = 0x8a8a90;
  const left = surface(depth, height, WALL_GREY);
  left.rotation.y = Math.PI / 2;
  left.position.set(-width / 2, height / 2, depth / 2);

  const right = surface(depth, height, WALL_GREY);
  right.rotation.y = -Math.PI / 2;
  right.position.set(width / 2, height / 2, depth / 2);

  // Back wall (behind the projector): grey like the sides. It faces into the
  // room, and planes are only drawn from the side they face, so from the
  // usual camera outside the room it's invisible and doesn't block the view.
  // It only shows when you orbit round to look back at the projector.
  const back = surface(width, height, WALL_GREY);
  back.rotation.y = Math.PI;
  back.position.set(0, height / 2, depth);

  for (const side of [left, right, back]) {
    side.material.emissive.set(WALL_GREY);
    side.material.emissiveIntensity = 0.25;
  }
}

// Wooden boards, drawn on a canvas: long planks with slightly different
// colours, darker gaps between them, and wavy grain lines.
function woodTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext("2d");
  const planks = 16; // planks across the texture (more = skinnier)
  const plankW = c.width / planks;

  for (let i = 0; i < planks; i++) {
    const x = i * plankW;
    // Each plank a slightly different warm brown
    const shade = 0.85 + Math.random() * 0.25;
    ctx.fillStyle = `rgb(${150 * shade}, ${100 * shade}, ${60 * shade})`;
    ctx.fillRect(x, 0, plankW, c.height);

    // Grain: thin wavy darker lines running along the plank
    ctx.strokeStyle = "rgba(70, 40, 20, 0.25)";
    ctx.lineWidth = 2;
    for (let g = 0; g < 4; g++) {
      const gx = x + 6 + Math.random() * (plankW - 12);
      const wobble = 2 + Math.random() * 3;
      ctx.beginPath();
      for (let y = 0; y <= c.height; y += 16) {
        ctx.lineTo(gx + Math.sin(y / 90 + g) * wobble, y);
      }
      ctx.stroke();
    }

    // Board ends: a short dark line across the plank at a random point
    ctx.fillStyle = "rgba(40, 22, 10, 0.8)";
    ctx.fillRect(x, Math.random() * c.height, plankW, 3);
    // Gap between planks
    ctx.fillRect(x, 0, 3, c.height);
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 1.4); // planks run from the front of the room to the wall
  t.anisotropy = 8; // keeps it sharp at a low viewing angle
  return t;
}
