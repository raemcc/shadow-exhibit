// All the numbers you might want to tweak, in one place.
// Distances are in metres. The projection wall sits at z = 0, visitors stand
// in front of it, and the projector is behind them, so their bodies block the light.
import * as THREE from "three";

export const WALL = { width: 8, height: 4.5 };
export const PROJECTOR_POS = new THREE.Vector3(0, 0.8, 7.5);
export const PROJECTOR_AIM = new THREE.Vector3(0, 1.9, 0);

// Taped rectangle on the floor around the figures.
// padding = space around the figures, tape = tape width.
export const MARKER = { padding: 0.8, tape: 0.06, color: 0xff7a1a };

// ---------------------------------------------------------------------------
// Visitors
// ---------------------------------------------------------------------------
// e.g. frameList("parent", "walk", 6) -> parent-walk-01.png ... parent-walk-06.png
const frameList = (name, pose, count) =>
  Array.from(
    { length: count },
    (_, i) =>
      `assets/figures/${name}-${pose}-${String(i + 1).padStart(2, "0")}.png`,
  );

// startX: where they walk in from. x: where they stop in front of the wall.
export const FIGURES = [
  {
    name: "parent",
    height: 1.75,
    startX: -4.5,
    x: -0.7,
    z: 2,
    frames: frameList("parent", "walk", 6),
    reach: frameList("parent", "reach", 8),
  },
  {
    name: "child",
    height: 1.35,
    startX: -3.9,
    x: 0.6,
    z: 2,
    frames: frameList("child", "walk", 6),
    reach: frameList("child", "reach", 8),
  },
];
export const FIGURE_COLOR = 0xe8202a; // bright red, so the people stand out from their dark shadows
export const WALK_SPEED = 0.9; // metres per second
export const REACH_DELAY = 0.6; // seconds to pause after arriving before reaching up
export const FRAME_RATE = 8; // flipbook frames per second

// ---------------------------------------------------------------------------
// Projected content. Colour key from the storyboard:
// blue = hovered, green = chosen, red = under threat.
// ---------------------------------------------------------------------------
export const COLOURS = {
  idle: "#e9e4ff",
  hovered: "#5aa9ff",
  chosen: "#5fd37a",
  threat: "#ff6a55",
};
export const BUBBLE_LABELS = ["Friends", "Family", "Sleep", "Music", "Hobby"];

// Distractions (Fresco animations). width = size on the projected image, in px.
export const DISTRACTIONS = {
  spike: { frames: 11, width: 120 },
  badge: { frames: 11, width: 60 },
  infinite: { frames: 11, width: 60 },
};
export const DISTRACTION_FPS = 10;
export const BARRAGE = {
  spawnEvery: 0.3, // seconds between new distractions
  speed: 0.12, // fraction of the projected image per second
  spawnDistance: 0.45, // how far from the bubble they start
};

// ---------------------------------------------------------------------------
// Camera views (use these as shots when screen recording)
// ---------------------------------------------------------------------------
export const VIEWS = {
  wide: { pos: [7.5, 4.5, 9], look: [0, 1.5, 2] },
  visitor: { pos: [0.3, 1.7, 7.2], look: [0, 1.6, 0] },
  wall: { pos: [0, 2.2, 3.8], look: [0, 2.2, 0] },
};
