// What the projector shows: drifting priority bubbles, and the barrage of
// distractions that swarm one of them. Positions are in 0-1 coordinates
// of the projected image.
import {
  COLOURS,
  BUBBLE_LABELS,
  DISTRACTIONS,
  DISTRACTION_FPS,
  BARRAGE,
} from "./config.js";
import { loadImage } from "./textures.js";

const numbered = (name, count) =>
  Array.from(
    { length: count },
    (_, i) => `assets/projection/${name}-${String(i + 1).padStart(2, "0")}.png`,
  );

// ---------------------------------------------------------------------------
// A priority bubble ("Friends", "Family", ...) that drifts gently
// ---------------------------------------------------------------------------
class Bubble {
  constructor(label, i) {
    this.label = label;
    this.hovered = false; // a visitor's shadow is touching it
    this.chosen = false; // the family picked it together
    this.threatened = false; // the barrage is swarming it
    this.x = 0.22 + i * 0.135;
    this.y = 0.42 + (i % 2) * 0.16;
    this.r = 0.065;
    this.phase = i * 1.7;
  }

  // Which colour to show (a key of COLOURS): threat wins over chosen, and so on
  get state() {
    if (this.threatened) return "threat";
    if (this.chosen) return "chosen";
    if (this.hovered) return "hovered";
    return "idle";
  }

  positionAt(t) {
    return {
      x: this.x + Math.sin(t * 0.3 + this.phase) * 0.03,
      y: this.y + Math.cos(t * 0.25 + this.phase) * 0.03,
    };
  }
}

// ---------------------------------------------------------------------------
// Barrage: distractions stream in towards the target bubble, which turns red
// ---------------------------------------------------------------------------
class Barrage {
  constructor(target) {
    this.target = target;
    this.on = false;
    this.lastSpawn = 0;
    this.items = [];
  }

  setOn(on) {
    this.on = on;
    this.items = [];
    this.target.threatened = on;
  }

  update(t, dt) {
    if (!this.on) return;
    const target = this.target.positionAt(t);

    if (t - this.lastSpawn > BARRAGE.spawnEvery) {
      this.lastSpawn = t;
      const types = Object.keys(DISTRACTIONS);
      const angle = Math.random() * Math.PI * 2;
      this.items.push({
        type: types[Math.floor(Math.random() * types.length)],
        x: target.x + Math.cos(angle) * BARRAGE.spawnDistance,
        y: target.y + Math.sin(angle) * BARRAGE.spawnDistance,
        born: t,
      });
    }

    for (const d of this.items) {
      const dx = target.x - d.x;
      const dy = target.y - d.y;
      const dist = Math.hypot(dx, dy);
      d.x += (dx / dist) * BARRAGE.speed * dt;
      d.y += (dy / dist) * BARRAGE.speed * dt;
      d.dist = dist;
    }
    // Remove the ones that reached the bubble
    this.items = this.items.filter((d) => d.dist > this.target.r * 0.6);
  }
}

// ---------------------------------------------------------------------------
// Everything drawn into the projector's canvas
// ---------------------------------------------------------------------------
export class WallProjection {
  // Use this rather than `new WallProjection`, since the images load asynchronously
  static async load() {
    const [outline, fill, ...distractionFrames] = await Promise.all([
      loadImage("assets/projection/bubble.png"),
      loadImage("assets/projection/bubble-fill.png"),
      ...Object.entries(DISTRACTIONS).map(async ([name, d]) =>
        (await Promise.all(numbered(name, d.frames).map(loadImage))).filter(Boolean),
      ),
    ]);
    const distractions = {};
    Object.entries(DISTRACTIONS).forEach(([name, d], i) => {
      distractions[name] = { frames: distractionFrames[i], width: d.width };
    });
    return new WallProjection(outline, fill, distractions);
  }

  constructor(bubbleOutline, bubbleFill, distractions) {
    // Hand-drawn bubble: the outline, plus a solid shape used for the colour fill
    this.bubbleOutline = bubbleOutline;
    this.tintedFills = bubbleFill ? tintPerState(bubbleFill) : {};
    this.distractions = distractions;
    this.bubbles = BUBBLE_LABELS.map((label, i) => new Bubble(label, i));
    this.barrage = new Barrage(this.bubbles[1]);
  }

  update(t, dt) {
    this.barrage.update(t, dt);
  }

  draw(ctx, W, H, t) {
    // Background projected light (dim blue), so shadows read clearly on the wall
    ctx.fillStyle = "#4a5578";
    ctx.fillRect(0, 0, W, H);
    for (const b of this.bubbles) this.drawBubble(ctx, W, H, b, t);
    for (const d of this.barrage.items) this.drawDistraction(ctx, W, H, d, t);
  }

  drawBubble(ctx, W, H, b, t) {
    const p = b.positionAt(t);
    const x = p.x * W;
    const y = p.y * H;
    const r = b.r * W;
    const fill = this.tintedFills[b.state];
    if (this.bubbleOutline && fill) {
      const w = r * 2.6;
      const h = w * (this.bubbleOutline.height / this.bubbleOutline.width);
      ctx.drawImage(fill, x - w / 2, y - h / 2, w, h);
      ctx.drawImage(this.bubbleOutline, x - w / 2, y - h / 2, w, h);
    } else {
      // No images: plain coloured circle
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = COLOURS[b.state];
      ctx.fill();
    }
    ctx.fillStyle = "#1b1b2a";
    ctx.font = `bold ${Math.round(r * 0.38)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(b.label, x, y);
  }

  drawDistraction(ctx, W, H, d, t) {
    const type = this.distractions[d.type];
    if (!type.frames.length) return;
    const img =
      type.frames[Math.floor((t - d.born) * DISTRACTION_FPS) % type.frames.length];
    const w = type.width;
    const h = w * (img.height / img.width);
    ctx.drawImage(img, d.x * W - w / 2, d.y * H - h / 2, w, h);
  }
}

// The fill shape recoloured once per state, so it isn't redone every frame
function tintPerState(image) {
  const tinted = {};
  for (const [state, colour] of Object.entries(COLOURS)) {
    const c = document.createElement("canvas");
    c.width = image.width;
    c.height = image.height;
    const g = c.getContext("2d");
    g.drawImage(image, 0, 0);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = colour;
    g.fillRect(0, 0, c.width, c.height);
    tinted[state] = c;
  }
  return tinted;
}
