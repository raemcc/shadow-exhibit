// One family's visit to the exhibit, as a state machine.
// The states control the pattern of events, the same for everyone:
//
//   walking ──(everyone has arrived)──▶ interacting ──(time's up, everyone has
//   finished)──▶ choosing ──(everyone gathered, reached up together)──▶ chosen
//
// What each figure does inside a state comes from its behaviours (config.js,
// src/behaviours.js), so the parent and child can act differently.
import { PROJECTOR_POS, VISIT } from "./config.js";

// ---------------------------------------------------------------------------
// States
// ---------------------------------------------------------------------------
class State {
  constructor(visit) {
    this.visit = visit;
  }

  // Run a behaviour method for every figure; returns their results
  call(method) {
    const { visit } = this;
    return visit.figures.map((f) => f.behaviour[this.name]?.[method]?.(f, visit));
  }

  // Updates every figure's behaviour; true once all say they're done
  everyoneDone() {
    return this.call("update").every(Boolean);
  }

  enter() {
    this.call("enter");
  }

  // Return the name of the next state to move to it, or null to stay
  update() {
    return null;
  }
}

class Walking extends State {
  name = "walking";
  update() {
    return this.everyoneDone() ? "interacting" : null;
  }
}

class Interacting extends State {
  name = "interacting";
  update() {
    const done = this.everyoneDone();
    if (!this.wrappingUp && this.visit.stateTime >= VISIT.interactFor) {
      this.wrappingUp = true;
      this.call("wrapUp");
    }
    return this.wrappingUp && done ? "choosing" : null;
  }
}

class Choosing extends State {
  name = "choosing";
  enter() {
    const { visit } = this;
    for (const f of visit.figures) visit.hover(f, null);
    // First proposal wins (in the order of FIGURES); if nobody proposes,
    // go with the bubble the family touched most
    const proposals = this.call("propose").filter(Boolean);
    visit.choice = proposals[0] ?? visit.mostHovered() ?? visit.bubbles[0];
    this.phase = "gathering";
    super.enter();
  }
  update() {
    const { visit } = this;
    if (this.phase === "gathering" && this.everyoneDone()) {
      // Everyone's under the bubble: reach up together
      for (const f of visit.figures) {
        f.face(1);
        f.play("reach", visit.t);
      }
      this.phase = "reaching";
    } else if (this.phase === "reaching" && visit.figures.every((f) => f.animationDone)) {
      for (const f of visit.figures) visit.hover(f, visit.choice);
      visit.choice.chosen = true;
      this.phase = "chosen"; // hold here until the visit is replayed
    }
    return null;
  }
}

const STATES = { walking: Walking, interacting: Interacting, choosing: Choosing };

// ---------------------------------------------------------------------------
// The visit
// ---------------------------------------------------------------------------
export class Visit {
  constructor(figures, projection, projector) {
    this.figures = figures;
    this.bubbles = projection.bubbles;
    this.projector = projector;
    this.t = 0;
    this.dt = 0;
    this.reset();
  }

  // Start the visit again from the beginning
  reset() {
    for (const f of this.figures) f.reset(this.t);
    for (const b of this.bubbles) {
      b.hovered = false;
      b.chosen = false;
    }
    this.choice = null;
    this.hoverTime = new Map(); // figure -> Map(bubble -> seconds touched)
    this.goTo("walking");
  }

  goTo(name) {
    this.state = new STATES[name](this);
    this.stateStart = this.t;
    this.state.enter();
  }

  get stateName() {
    return this.state.name;
  }
  get stateTime() {
    return this.t - this.stateStart;
  }

  // Call every frame
  update(t, dt) {
    this.t = t;
    this.dt = dt;
    const next = this.state.update();
    if (next) this.goTo(next);

    for (const f of this.figures) {
      f.update(t);
      if (f.hovering) {
        const times = this.hoverTime.get(f) ?? new Map();
        times.set(f.hovering, (times.get(f.hovering) ?? 0) + dt);
        this.hoverTime.set(f, times);
      }
    }
    for (const b of this.bubbles) {
      b.hovered = this.figures.some((f) => f.hovering === b);
    }
  }

  // ---- Helpers for behaviours ---------------------------------------------

  // Mark the bubble a figure's shadow is touching (null for none)
  hover(figure, bubble) {
    figure.hovering = bubble;
  }

  bubbleNamed(label) {
    return this.bubbles.find((b) => b.label === label) ?? null;
  }

  figureNamed(name) {
    return this.figures.find((f) => f.name === name) ?? null;
  }

  mostHoveredBy(figure) {
    return best(this.hoverTime.get(figure) ?? new Map());
  }

  mostHovered() {
    const total = new Map();
    for (const times of this.hoverTime.values())
      for (const [b, s] of times) total.set(b, (total.get(b) ?? 0) + s);
    return best(total);
  }

  // Where a figure should stand so its shadow lands on a bubble: the point on
  // the line from the projector to the bubble on the wall, at the figure's
  // depth, plus its side offset.
  standX(bubble, figure) {
    const wall = this.projector.wallPoint(bubble.x, bubble.y);
    const P = PROJECTOR_POS;
    const k = (P.z - figure.z) / (P.z - wall.z);
    return P.x + (wall.x - P.x) * k + figure.side;
  }
}

// The key with the biggest value, or null if empty
function best(map) {
  let top = null;
  let most = 0;
  for (const [key, value] of map)
    if (value > most) {
      top = key;
      most = value;
    }
  return top;
}
