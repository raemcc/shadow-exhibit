// Loading and drawing images and textures.
import * as THREE from "three";

const loader = new THREE.TextureLoader();

// Loads a texture; resolves to null if the file is missing.
export function loadTexture(path) {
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

// Loads several textures, skipping any that are missing.
export async function loadTextures(paths) {
  return (await Promise.all(paths.map(loadTexture))).filter(Boolean);
}

// Loads a plain image (for drawing on a 2D canvas); null if missing.
export function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

// Wooden floor: planks drawn on a canvas, repeated across the floor
export function woodTexture(maxAnisotropy) {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d");
  const plankH = 64; // 8 planks per tile
  for (let row = 0; row < c.height / plankH; row++) {
    const y = row * plankH;
    const offset = (row * 197) % c.width; // stagger plank ends between rows
    for (let x = -offset; x < c.width; x += 256) {
      const shade = 0.85 + Math.random() * 0.3;
      g.fillStyle = `rgb(${150 * shade}, ${100 * shade}, ${60 * shade})`;
      g.fillRect(x, y, 256, plankH);
      // grain lines
      g.strokeStyle = "rgba(70, 40, 20, 0.25)";
      g.lineWidth = 1;
      for (let i = 0; i < 6; i++) {
        const gy = y + 6 + Math.random() * (plankH - 12);
        g.beginPath();
        g.moveTo(x, gy);
        g.bezierCurveTo(x + 80, gy + 3, x + 170, gy - 3, x + 256, gy);
        g.stroke();
      }
      // gap at the plank's end
      g.fillStyle = "rgba(40, 22, 10, 0.8)";
      g.fillRect(x, y, 2, plankH);
    }
    // gap between rows
    g.fillStyle = "rgba(40, 22, 10, 0.8)";
    g.fillRect(0, y, c.width, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 4); // 12 m floor / 4 = 3 m tiles, planks ~37 cm wide
  t.anisotropy = maxAnisotropy;
  return t;
}

// Stick figure drawn on a canvas, used when the figure PNGs are missing
export function placeholderTexture(isChild) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const g = c.getContext("2d");
  g.strokeStyle = "#111";
  g.lineWidth = 14;
  g.lineCap = "round";
  const head = isChild ? 52 : 44;
  const line = (x1, y1, x2, y2) => {
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
  };
  g.beginPath();
  g.arc(128, 70, head, 0, Math.PI * 2);
  g.stroke(); // head
  line(128, 70 + head, 128, 330); // body
  line(128, 180, 50, 270); // arms
  line(128, 180, 206, 270);
  line(128, 330, 70, 500); // legs
  line(128, 330, 186, 500);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
