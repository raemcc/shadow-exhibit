// ui.js: on-screen controls for moving through the story.
//
// Buttons: Restart, Prev, the 8 beats, Next, Hands (debug dots), Hide.
// Keys:    Space restart, Left/Right prev/next, 1-8 jump to a beat,
//          H hand dots, C show/hide the controls.
// Add ?clean to the address to start with the controls (and cursor) hidden,
// for screen recording.
import { time, BEATS } from "./time.js";

export function setupUI(wall) {
  const params = new URLSearchParams(location.search);

  // Go to a beat by reloading the page with ?beat=n (keeps ?clean if it's set)
  const goTo = (n) => {
    n = Math.min(Math.max(n, 1), BEATS.length);
    params.set("beat", n);
    location.search = params.toString();
  };
  const restart = () => goTo(1);
  const toggleHands = () => (wall.showHands = !wall.showHands);

  // ---- The bar of buttons ----
  const bar = document.createElement("div");
  bar.id = "controls";
  const button = (label, onClick, title) => {
    const b = document.createElement("button");
    b.textContent = label;
    if (title) b.title = title;
    b.addEventListener("click", (e) => { e.stopPropagation(); onClick(); b.blur(); });
    bar.appendChild(b);
    return b;
  };
  button("⟲ Restart", restart, "Space");
  button("‹ Prev", () => goTo((time.beat || 1) - 1), "Left arrow");
  const beatButtons = BEATS.map((name, i) => button(`${i + 1} ${name}`, () => goTo(i + 1), `Key ${i + 1}`));
  button("Next ›", () => goTo((time.beat || 1) + 1), "Right arrow");
  button("Hands", toggleHands, "H");
  button("Hide", () => setHidden(true), "C (press C to show again)");
  document.body.appendChild(bar);

  // Highlight the beat that's playing
  time.onBeat = (n) => {
    beatButtons.forEach((b, i) => b.classList.toggle("current", i + 1 === n));
    if (n >= time.target) overlay.classList.remove("on");
  };

  // ---- Black screen shown while skipping ahead ----
  const overlay = document.createElement("div");
  overlay.id = "skipping";
  overlay.textContent = `Skipping to ${time.target} ${BEATS[time.target - 1]}...`;
  if (time.target > 1) overlay.classList.add("on");
  document.body.appendChild(overlay);

  // ---- Hiding (clean view) ----
  const setHidden = (hidden) => document.body.classList.toggle("clean", hidden);
  setHidden(params.has("clean"));

  addEventListener("keydown", (e) => {
    if (e.key === " ") restart();
    else if (e.key === "ArrowLeft") goTo((time.beat || 1) - 1);
    else if (e.key === "ArrowRight") goTo((time.beat || 1) + 1);
    else if (e.key >= "1" && e.key <= String(BEATS.length)) goTo(Number(e.key));
    else if (e.key === "h") toggleHands();
    else if (e.key === "c") setHidden(!document.body.classList.contains("clean"));
  });
}
