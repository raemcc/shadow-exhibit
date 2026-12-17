// speech.js: speech bubbles above the visitors' heads, like the storyboard.
// They're in the room (not projected), so they don't cast shadows.
// A Sprite always faces the camera, so the text is always readable.
import * as THREE from "three";

const FONT = '"Chalkboard SE", "Comic Sans MS", cursive';

export function speechBubble(text) {
  // Draw the bubble on a canvas: white rounded box, little tail, black text
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d");
  ctx.font = `40px ${FONT}`;
  const pad = 28;
  c.width = Math.ceil(ctx.measureText(text).width) + pad * 2;
  c.height = 40 + pad * 2 + 24; // text + padding + tail

  const boxH = c.height - 24;
  ctx.fillStyle = "white";
  ctx.strokeStyle = "black";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(2, 2, c.width - 4, boxH - 4, 30);
  ctx.fill();
  ctx.stroke();
  // Tail pointing down at the speaker
  ctx.beginPath();
  ctx.moveTo(c.width / 2 - 16, boxH - 4);
  ctx.lineTo(c.width / 2, c.height - 2);
  ctx.lineTo(c.width / 2 + 16, boxH - 4);
  ctx.fill();
  ctx.stroke();

  ctx.font = `40px ${FONT}`; // setting the canvas size resets the font
  ctx.fillStyle = "black";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, c.width / 2, boxH / 2);

  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true }),
  );
  const height = 0.42; // metres tall in the room
  sprite.scale.set(height * (c.width / c.height), height, 1);
  sprite.renderOrder = 10; // always drawn on top
  return sprite;
}
