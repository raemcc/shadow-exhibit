// wall.js: everything the projector shows on the wall.
// Right now that's the priority bubbles; the distractions get added later.
//
// It redraws the projector's canvas every frame, so things can move.
// Positions are 0-1 across (x) and down (y) the projected picture,
// so (0.5, 0.5) is the middle whatever size the canvas is.
//
// HOW THE BUBBLES REACT (this is the exhibit's tracking, simulated):
// every frame main.js tells the wall where each visitor's shadow hands are.
//   no hands on a bubble           -> idle (white)
//   one person's hand on it        -> hovered (blue)
//   BOTH people's hands on it      -> hovered, and a ring fills up while they hold
//   ring full                      -> chosen (green): the other bubbles disappear,
//                                     and the chosen one grows and moves to the centre
//
// THE BARRAGE: distractions fly in from the edges towards the chosen bubble.
//   flies into a visitor's shadow  -> blocked: it pops
//   reaches the bubble             -> the bubble shrinks a little
import { loadImage, recolour } from "./images.js";
import { later } from "./time.js";

// Colour key from the storyboard
export const COLOURS = {
  idle: "#ffffff",
  hovered: "#5aa9ff", // blue: a shadow hand is on it
  chosen: "#5fd37a", // green: picked together
  threat: "#ff5a4a", // red: under attack from distractions
};
const BACKGROUND = "#3d4260"; // dim, not black, so shadows have light to block

const BUBBLE_WIDTH = 0.15; // fraction of the picture's width
const FLOAT = { distance: 0.008, speed: 0.6 }; // gentle idle bobbing
const APPEAR = { time: 1.4, gap: 0.35, rise: 0.04 }; // fade-in: seconds, stagger, how far they float up
const HOLD_TIME = 2.5; // seconds both people must hold a bubble to choose it
const CHOSEN = { x: 0.5, y: 0.6, grow: 1.6, speed: 1.2 }; // where the chosen bubble moves to, how big it gets, how quickly
// Credits: fade in/out time (seconds), reading time (seconds per word, plus a bit extra), line spacing, text block width (fraction of the picture), font size, how faded the bubble gets
// (width 0.4 keeps the text clear of their shadows while they watch from the "watch" spots in story.js)
const CREDITS = { fade: 1.5, perWord: 0.3, readExtra: 2, gap: 0.075, width: 0.4, size: 42, dimTo: 0.3 };

// Distractions: your Fresco animations. width = fraction of the picture's width.
const DISTRACTIONS = {
  spike: { frames: 11, width: 0.07 }, // buzzing / vibration
  badge: { frames: 11, width: 0.04 }, // notification badge
  infinite: { frames: 11, width: 0.035 }, // endless scrolling feed
};
const DISTRACTION_COLOUR = "#ffffff";
const DISTRACTION_FPS = 10;
const BARRAGE = {
  every: 0.22, // seconds between new distractions
  speed: 0.16, // how fast they fly (fraction of the picture's width per second)
  shrinkPerHit: 0.03, // how much the bubble shrinks each time one gets through
  smallest: 0.5, // the bubble never shrinks below half size
};

// The bubbles and where they sit on the wall. They're placed where the
// visitors' shadow hands reach in the story (see story.js):
//   Hobby  - the child's hand lands here first
//   Sleep  - the parent's hand lands here first
//   Family - in the centre, where they both reach together
// (Anything projected right behind a body disappears into its shadow,
// just like in real life, so bubbles sit around the shadows, not behind them.)
const BUBBLES = [
  { label: "Music", x: 0.1, y: 0.3 },
  { label: "Friends", x: 0.3, y: 0.27 },
  { label: "Pets", x: 0.5, y: 0.2 },
  { label: "Outdoors", x: 0.72, y: 0.24 },
  { label: "Hobby", x: 0.19, y: 0.55 },
  { label: "Family", x: 0.49, y: 0.555 },
  { label: "Sleep", x: 0.75, y: 0.47 },
];

export class Wall {
  constructor(projector) {
    this.projector = projector;
    this.time = 0;
    this.hands = []; // where the shadow hands are this frame
    this.showHands = false; // debug dots (press H)
    this.chosen = null; // the bubble they picked together
    this.distractions = []; // flying in during the barrage
    this.pops = []; // little bursts where distractions got blocked
    this.barrage = false; // is the barrage on?
    this.spawnClock = 0;
    this.stats = { blocked: 0, hits: 0 };
    this.message = null; // end message: { lines, appear }
    this.hint = null; // line of text at the top: { text, colour, appear, showing }
    this.nextHint = null; // waiting to replace the current one
    this.credits = null; // scrolling text: { lines, y, done }
    this.dimChoice = false; // chosen bubble faded and grey (during the credits)
    this.focusing = false; // chosen bubble moving to the centre and growing
    this.leaving = false; // fading everything out at the end

    this.bubbles = BUBBLES.map((b) => ({
      ...b,
      state: "idle",
      phase: Math.random() * Math.PI * 2, // so they don't all bob in time
      shown: false, // has it been told to appear?
      appear: 0, // 0 = invisible, 1 = fully there
      hold: 0, // 0-1, how full the "hold together" ring is
      fade: 1, // 1 = normal, lower = faded out
      size: 1, // shrinks when distractions get through
      grow: 1, // grows once chosen
      dim: 1, // 1 = normal, lower = faded (during the credits)
      grey: 0, // 0 = colour, 1 = greyscale
      flash: 0, // briefly flashes when hit
    }));
  }

  async load() {
    const outline = await loadImage("assets/projection/bubble.png");
    const fill = await loadImage("assets/projection/bubble-fill.png");
    // Pre-colour the outline once for every state, and the fill in green
    this.outlines = {};
    for (const [state, colour] of Object.entries(COLOURS)) {
      this.outlines[state] = recolour(outline, colour);
    }
    this.chosenFill = recolour(fill, COLOURS.chosen);
    this.threatFill = recolour(fill, COLOURS.threat);
    // Grey versions, for when the chosen bubble drains of colour
    this.greyFill = recolour(fill, "#8a8a8a");
    this.greyOutline = recolour(outline, "#bdbdbd");

    // Load every frame of every distraction animation, recoloured
    this.distractionFrames = {};
    for (const [name, { frames }] of Object.entries(DISTRACTIONS)) {
      const paths = Array.from({ length: frames }, (_, i) =>
        `assets/projection/${name}-${String(i + 1).padStart(2, "0")}.png`);
      const images = await Promise.all(paths.map(loadImage));
      this.distractionFrames[name] = images.map((img) => recolour(img, DISTRACTION_COLOUR));
    }
  }

  // Start / stop the stream of distractions at the chosen bubble
  // (The bubble stays green until the first distraction actually hits it.)
  startBarrage() {
    this.barrage = true;
  }
  stopBarrage() {
    this.barrage = false;
  }

  // Protected: they're holding the barrier together, so the bubble turns
  // green again and grows back to full size while they hold it.
  // (The barrage keeps coming until stopBarrage(); the barrier blocks it.)
  protect() {
    this.chosen.state = "chosen";
    this.protected = true;
  }

  // A line of text at the top of the wall, gently pulsing, until hideHint().
  // If one's already showing, it fades out first and the new one fades in.
  showHint(text, colour = COLOURS.hovered) {
    const next = { text, colour, appear: 0, showing: true };
    if (this.hint && this.hint.appear > 0) {
      this.hint.showing = false;
      this.nextHint = next;
    } else {
      this.hint = next;
    }
  }
  hideHint() {
    if (this.hint) this.hint.showing = false;
  }

  // Credits: the chosen bubble fades out and turns grey, the text fades in
  // in the middle of the wall, stays long enough to read, then fades out and
  // the bubble comes back to full colour. Returns a promise for when it's done.
  rollCredits(lines) {
    this.dimChoice = true;
    return new Promise((done) => {
      later(() => {
        // Wrap the text into a justified block, centred on the wall.
        // How long it stays depends on how many words there are to read.
        const text = lines.join(" ");
        const rows = this.wrapText(text);
        const hold = text.split(" ").length * CREDITS.perWord + CREDITS.readExtra;
        const y = 0.5 - ((rows.length - 1) * CREDITS.gap) / 2;
        this.credits = { rows, y, t: 0, hold, done: () => {
          this.dimChoice = false;
          later(done, 1200); // give the colour time to come back
        } };
      }, 1200); // give the bubble time to fade first
    });
  }

  // The chosen bubble glides to the centre and grows
  focusChoice() {
    this.focusing = true;
  }

  // The end message, fading in at the top of the wall
  showMessage(lines) {
    this.message = { lines, appear: 0 };
  }

  // Wall resets for the next pair: everything fades out
  reset() {
    this.leaving = true;
  }

  // Find a bubble by its label, e.g. wall.bubble("Family")
  bubble(label) {
    return this.bubbles.find((b) => b.label === label);
  }

  // Bubbles drift onto the wall one after another.
  // Returns a promise that finishes when the last one is fully in.
  showBubbles() {
    this.bubbles.forEach((b, i) => {
      later(() => (b.shown = true), i * APPEAR.gap * 1000);
    });
    const total = (this.bubbles.length - 1) * APPEAR.gap + APPEAR.time;
    return new Promise((done) => later(done, total * 1000));
  }

  // A promise that finishes when the pair have chosen a bubble together,
  // so the story can wait for it: `await wall.waitForChoice()`
  waitForChoice() {
    return new Promise((done) => (this.onChosen = done));
  }

  // Called every frame by main.js.
  // hands: [{ who: "parent", x, y }, ...] in picture coordinates (0-1)
  // inShadow(x, y): true if that spot of the picture is in someone's shadow
  update(dt, hands = [], inShadow = () => false) {
    this.dt = dt;
    this.time += dt;
    this.hands = hands;
    const { ctx, width, height } = this.projector;

    ctx.fillStyle = BACKGROUND;
    ctx.fillRect(0, 0, width, height);

    for (const b of this.bubbles) {
      this.react(b);
      this.drawBubble(b, ctx, width, height);
    }
    this.updateDistractions(inShadow);
    this.drawDistractions(ctx, width, height);
    this.drawHint(ctx, width, height);
    this.drawCredits(ctx, width, height);
    this.drawMessage(ctx, width, height);
    if (this.showHands) this.drawHands(ctx, width, height);

    this.projector.update();
  }

  // Work out a bubble's state from whose hands are on it
  react(b) {
    b.flash = Math.max(b.flash - this.dt * 3, 0);
    // Once one is chosen, it stays chosen (green, or red under threat).
    // The rest fade away completely; the chosen one glides to the centre and grows.
    if (this.chosen) {
      const k = Math.min(this.dt * CHOSEN.speed, 1); // a fraction of the way each frame
      if (b === this.chosen) {
        // Fade and grey out during the credits, back to colour after
        const f = Math.min(this.dt * 2, 1);
        b.dim += ((this.dimChoice ? CREDITS.dimTo : 1) - b.dim) * f;
        b.grey += ((this.dimChoice ? 1 : 0) - b.grey) * f;
        if (this.focusing) {
          b.x += (CHOSEN.x - b.x) * k;
          b.y += (CHOSEN.y - b.y) * k;
          b.grow += (CHOSEN.grow - b.grow) * k;
        }
        if (this.protected) b.size = Math.min(b.size + this.dt * 0.4, 1); // grows back
        if (this.leaving) b.fade = Math.max(b.fade - this.dt * 0.7, 0);
      } else {
        b.fade += (0 - b.fade) * Math.min(this.dt * 2, 1);
      }
      return;
    }
    if (b.appear < 1) return; // can't touch it until it's fully in

    // Whose hands are inside the bubble? (a Set ignores duplicates, so the
    // child's two hands on the same bubble still count as one person)
    const r = (BUBBLE_WIDTH / 2) * 0.85; // a bit smaller than the drawing
    const aspect = this.projector.width / this.projector.height;
    const who = new Set(
      this.hands
        .filter((h) => Math.hypot(h.x - b.x, (h.y - b.y) / aspect) < r)
        .map((h) => h.who),
    );

    if (who.size >= 2) {
      // Both people: fill the ring while they hold it
      b.state = "hovered";
      b.hold = Math.min(b.hold + this.dt / HOLD_TIME, 1);
      if (b.hold === 1) {
        b.state = "chosen";
        this.chosen = b;
        this.onChosen?.(b);
      }
    } else {
      // One person or nobody: blue or white, and the ring drains away
      b.state = who.size === 1 ? "hovered" : "idle";
      b.hold = Math.max(b.hold - this.dt / 0.6, 0);
    }
  }

  drawBubble(b, ctx, width, height) {
    // Fading in: move `appear` from 0 towards 1
    if (b.shown) b.appear = Math.min(b.appear + this.dt / APPEAR.time, 1);
    if (b.appear === 0) return; // not on the wall yet
    const ease = 1 - (1 - b.appear) ** 3; // starts fast, settles gently

    // Idle float: slow sine waves, slightly different side-to-side and up-down.
    // While appearing it also rises up from a little below its spot.
    const t = this.time * FLOAT.speed + b.phase;
    const x = (b.x + Math.sin(t) * FLOAT.distance * 0.6) * width;
    const y = (b.y + Math.sin(t * 1.3) * FLOAT.distance + (1 - ease) * APPEAR.rise) * height;

    // Size, keeping the drawing's proportions. x, y is the bubble's centre.
    // Grows from 80% to full size as it appears.
    const w = BUBBLE_WIDTH * width * (0.8 + 0.2 * ease) * b.size * b.grow;
    const h = w * (this.outlines.idle.height / this.outlines.idle.width);
    const alpha = ease * b.fade * b.dim;
    ctx.globalAlpha = alpha;

    // Colour and grey versions are drawn on top of each other, blended by
    // b.grey (0 = all colour, 1 = all grey)
    if (b.state === "chosen" || b.state === "threat") {
      // Solid fill: green when chosen, red under threat (brighter just after a hit)
      const fill = b.state === "chosen" ? this.chosenFill : this.threatFill;
      const fillAlpha = Math.min(0.85 + b.flash, 1) * alpha;
      ctx.globalAlpha = fillAlpha * (1 - b.grey);
      ctx.drawImage(fill, x - w / 2, y - h / 2, w, h);
      ctx.globalAlpha = fillAlpha * b.grey;
      ctx.drawImage(this.greyFill, x - w / 2, y - h / 2, w, h);
    }
    ctx.globalAlpha = alpha * (1 - b.grey);
    ctx.drawImage(this.outlines[b.state], x - w / 2, y - h / 2, w, h);
    ctx.globalAlpha = alpha * b.grey;
    ctx.drawImage(this.greyOutline, x - w / 2, y - h / 2, w, h);
    ctx.globalAlpha = alpha;

    // Label in the middle, same colour as the outline (white on green when chosen)
    const filled = b.state === "chosen" || b.state === "threat";
    ctx.fillStyle = filled ? "#ffffff" : COLOURS[b.state];
    ctx.font = `${Math.round(w * 0.16)}px "Chalkboard SE", "Comic Sans MS", cursive`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(b.label, x, y + h * 0.05);

    // The "hold together" ring: a green arc going round clockwise from the top
    if (b.hold > 0 && b.state === "hovered") {
      ctx.strokeStyle = COLOURS.chosen;
      ctx.lineWidth = w * 0.05;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.ellipse(x, y, w * 0.62, h * 0.68, 0, -Math.PI / 2, -Math.PI / 2 + b.hold * Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  drawHint(ctx, width, height) {
    const h = this.hint;
    if (!h) return;
    // Fade in or out, and pulse gently while it's showing
    h.appear = h.showing ? Math.min(h.appear + this.dt * 1.5, 1) : Math.max(h.appear - this.dt * 1.5, 0);
    // Once faded out, swap in the next line if there is one
    if (h.appear === 0 && !h.showing && this.nextHint) {
      this.hint = this.nextHint;
      this.nextHint = null;
    }
    const pulse = 0.85 + 0.15 * Math.sin(this.time * 3);
    ctx.globalAlpha = h.appear * pulse;
    ctx.fillStyle = h.colour;
    ctx.font = `48px "Chalkboard SE", "Comic Sans MS", cursive`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(h.text, width / 2, height * 0.08);
    ctx.globalAlpha = 1;
  }

  // Break the text into rows that fit the credits width. Returns
  // [{ words, justify }]: justify = false for the last row (left as normal).
  wrapText(text) {
    const { ctx, width } = this.projector;
    ctx.font = `${CREDITS.size}px "Chalkboard SE", "Comic Sans MS", cursive`;
    const maxWidth = CREDITS.width * width;
    const rows = [];
    let row = [];
    for (const word of text.split(" ")) {
      const attempt = [...row, word].join(" ");
      if (row.length && ctx.measureText(attempt).width > maxWidth) {
        rows.push({ words: row, justify: true });
        row = [word];
      } else {
        row.push(word);
      }
    }
    rows.push({ words: row, justify: false });
    return rows;
  }

  drawCredits(ctx, width, height) {
    const c = this.credits;
    if (!c) return;
    // Fade in, hold while it's read, fade out
    c.t += this.dt;
    const { fade } = CREDITS;
    const alpha = c.t < fade ? c.t / fade
      : c.t < fade + c.hold ? 1
      : Math.max(1 - (c.t - fade - c.hold) / fade, 0);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#ffffff";
    ctx.font = `${CREDITS.size}px "Chalkboard SE", "Comic Sans MS", cursive`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";

    const blockWidth = CREDITS.width * width;
    const left = (width - blockWidth) / 2;
    c.rows.forEach((row, i) => {
      const y = (c.y + i * CREDITS.gap) * height;
      if (!row.justify) {
        ctx.fillText(row.words.join(" "), left, y);
        return;
      }
      // Justified: share the leftover space equally between the gaps
      const wordsWidth = row.words.reduce((sum, w) => sum + ctx.measureText(w).width, 0);
      const gap = (blockWidth - wordsWidth) / (row.words.length - 1);
      let x = left;
      for (const word of row.words) {
        ctx.fillText(word, x, y);
        x += ctx.measureText(word).width + gap;
      }
    });
    ctx.globalAlpha = 1;
    // Faded back out: finished
    if (c.t >= fade * 2 + c.hold) {
      this.credits = null;
      c.done();
    }
  }

  drawMessage(ctx, width, height) {
    const m = this.message;
    if (!m) return;
    m.appear = this.leaving ? Math.max(m.appear - this.dt * 0.7, 0) : Math.min(m.appear + this.dt * 0.8, 1);
    ctx.globalAlpha = m.appear;
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    m.lines.forEach((line, i) => {
      ctx.font = `${i === 0 ? 44 : 56}px "Chalkboard SE", "Comic Sans MS", cursive`;
      ctx.fillText(line, width / 2, height * (0.12 + i * 0.09));
    });
    ctx.globalAlpha = 1;
  }

  // ---- Distractions -------------------------------------------------------

  updateDistractions(inShadow) {
    const target = this.chosen;
    const aspect = this.projector.width / this.projector.height;

    // New ones keep arriving while the barrage is on
    if (this.barrage) {
      this.spawnClock += this.dt;
      while (this.spawnClock > BARRAGE.every) {
        this.spawnClock -= BARRAGE.every;
        this.distractions.push(this.newDistraction(target, aspect));
      }
    }

    for (const d of this.distractions) {
      d.x += d.vx * this.dt;
      d.y += d.vy * this.dt;
      d.age += this.dt;

      // Blocked? It flew into someone's shadow: pop it
      if (inShadow(d.x, d.y)) {
        d.gone = true;
        this.pops.push({ x: d.x, y: d.y, age: 0 });
        this.stats.blocked++;
        continue;
      }
      // Got through? It reached the bubble: the bubble shrinks
      const r = (BUBBLE_WIDTH / 2) * 0.7 * target.size * target.grow;
      if (Math.hypot(d.x - target.x, (d.y - target.y) / aspect) < r) {
        d.gone = true;
        target.size = Math.max(target.size - BARRAGE.shrinkPerHit, BARRAGE.smallest);
        target.flash = 1;
        if (!this.protected) target.state = "threat"; // first hit: it turns red
        this.stats.hits++;
      }
      if (d.age > 15) d.gone = true; // tidy up anything that wandered off
    }
    this.distractions = this.distractions.filter((d) => !d.gone);

    for (const p of this.pops) p.age += this.dt;
    this.pops = this.pops.filter((p) => p.age < 0.35);
  }

  // A new distraction, starting just off the top or sides of the picture and
  // flying towards the target bubble (aimed a little loosely)
  newDistraction(target, aspect) {
    const types = Object.keys(DISTRACTIONS);
    const type = types[Math.floor(Math.random() * types.length)];
    const side = Math.random();
    let x, y;
    if (side < 0.4) { x = 0.1 + Math.random() * 0.8; y = -0.05; } // top
    else if (side < 0.7) { x = -0.04; y = Math.random() * 0.6; } // left
    else { x = 1.04; y = Math.random() * 0.6; } // right

    const aimX = target.x + (Math.random() - 0.5) * 0.06;
    const aimY = target.y + (Math.random() - 0.5) * 0.06;
    // Direction worked out in "wall space" so diagonal speeds look right
    const dx = aimX - x;
    const dy = (aimY - y) / aspect;
    const len = Math.hypot(dx, dy);
    const speed = BARRAGE.speed * (0.8 + Math.random() * 0.4);
    return {
      type, x, y, age: 0,
      vx: (dx / len) * speed,
      vy: (dy / len) * speed * aspect,
      frameOffset: Math.floor(Math.random() * 11),
    };
  }

  drawDistractions(ctx, width, height) {
    for (const d of this.distractions) {
      const frames = this.distractionFrames[d.type];
      const img = frames[(Math.floor(d.age * DISTRACTION_FPS) + d.frameOffset) % frames.length];
      const w = DISTRACTIONS[d.type].width * width;
      const h = w * (img.height / img.width);
      ctx.drawImage(img, d.x * width - w / 2, d.y * height - h / 2, w, h);
    }
    // Pops: a quick white ring that grows and fades
    for (const p of this.pops) {
      const k = p.age / 0.35;
      ctx.strokeStyle = `rgba(255, 255, 255, ${1 - k})`;
      ctx.lineWidth = 6 * (1 - k) + 1;
      ctx.beginPath();
      ctx.arc(p.x * width, p.y * height, 10 + k * 40, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Debug: a dot where each shadow hand is (press H)
  drawHands(ctx, width, height) {
    for (const h of this.hands) {
      ctx.fillStyle = h.who === "parent" ? "#ffcc00" : "#ff66cc";
      ctx.beginPath();
      ctx.arc(h.x * width, h.y * height, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
