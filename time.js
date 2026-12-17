// time.js: the story's clock, so it can be fast-forwarded.
//
// Jumping to a beat (?beat=4) reloads the page and plays the story from the
// start at SKIP_SPEED times normal speed behind a black screen, then drops
// back to normal speed when that beat begins. Everything still happens for
// real on the way (bubbles chosen, barrage started), so each beat starts in
// exactly the state the full story would leave it in.
const SKIP_SPEED = 20;

export const BEATS = ["Arrive", "Reach out", "Agree", "Barrage", "Struggle", "Cooperate", "Protected", "Leave"];

const params = new URLSearchParams(location.search);
const target = Math.min(Math.max(parseInt(params.get("beat")) || 1, 1), BEATS.length);

export const time = {
  scale: target > 1 ? SKIP_SPEED : 1, // how many times faster than normal
  beat: 0, // the beat currently playing (1-8)
  target, // the beat we're skipping to
  onBeat: () => {}, // ui.js listens to this
};

// setTimeout, but follows the story's clock
export const later = (fn, ms) => setTimeout(fn, ms / time.scale);

// Pause the story for a number of seconds
export const wait = (seconds) => new Promise((done) => later(done, seconds * 1000));

// story.js calls this at the start of each beat
export function beat(n) {
  time.beat = n;
  if (n >= time.target) time.scale = 1; // arrived: back to normal speed
  time.onBeat(n);
}
