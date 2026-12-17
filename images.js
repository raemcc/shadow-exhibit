// images.js: small helpers for loading and recolouring your drawings.
// Plain 2D canvas, nothing three.js-specific. Used by figure.js and wall.js.

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Couldn't load ${src}`));
    img.src = src;
  });
}

function blankCanvas(img) {
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  return c;
}

// Same drawing, different colour: draw it, then paint over only where it's drawn
export function recolour(img, colour) {
  const c = blankCanvas(img);
  const ctx = c.getContext("2d");
  ctx.drawImage(img, 0, 0);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = colour;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

// Fatter version of the drawing: stamp it in a ring of offsets around itself
export function thicken(img, px) {
  const c = blankCanvas(img);
  const ctx = c.getContext("2d");
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
    ctx.drawImage(img, Math.cos(a) * px, Math.sin(a) * px);
  }
  ctx.drawImage(img, 0, 0);
  return c;
}
