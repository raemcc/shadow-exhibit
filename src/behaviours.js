// How a figure acts WITHIN a state. The states in Visit.js decide WHEN things
// happen (walk up, then interact, then choose together); these decide HOW each
// figure does it. Give each figure its own behaviours in config.js, so the
// parent and child can act differently in the same state.
//
// A behaviour is an object with these methods, all optional except update:
//   enter(figure, visit)    the state has started
//   update(figure, visit)   every frame; return true once this figure has
//                           finished its part of the state
//   wrapUp(figure, visit)   the state wants to move on: finish up
//   propose(figure, visit)  (choosing only) suggest a bubble, or return null
//
// `visit` gives the time (visit.t, visit.dt) and helpers: visit.bubbles,
// visit.choice, visit.standX(bubble, figure), visit.hover(figure, bubble), ...
// Each function below makes a fresh behaviour, so figures never share one.

// ---------------------------------------------------------------------------
// Walking: walk in from the side to the figure's spot
// ---------------------------------------------------------------------------
export function walkIn({ speed = 0.9, delay = 0 } = {}) {
  return {
    enter(f, visit) {
      this.startAt = visit.t + delay;
    },
    update(f, visit) {
      if (visit.t < this.startAt) return false;
      return f.walkTowards(f.spotX, speed, visit.t, visit.dt);
    },
  };
}

// ---------------------------------------------------------------------------
// Interacting: wander between bubbles, reaching up so the shadow touches one,
// holding it for a while, then lowering the arm and trying another.
//   favourite / favouriteChance: how often it goes back to a favourite bubble
//   copies / copyChance: how often it copies what another figure is touching
// ---------------------------------------------------------------------------
export function browse({
  speed = 0.6,
  firstReachAfter = 0.6, // seconds before the first reach
  holdFor = 2.5, // seconds to keep the arm up on a bubble
  pauseFor = 0.5, // seconds between lowering the arm and moving on
  favourite = null,
  favouriteChance = 0.5,
  copies = null,
  copyChance = 0.5,
} = {}) {
  return {
    enter(f, visit) {
      this.phase = "idle";
      this.until = visit.t + firstReachAfter;
      this.target = null;
      this.wrappingUp = false;
    },
    wrapUp() {
      this.wrappingUp = true;
    },
    update(f, visit) {
      const { t, dt } = visit;
      switch (this.phase) {
        case "idle":
          if (this.wrappingUp) return true;
          if (t >= this.until) {
            this.target = this.pick(visit);
            this.phase = "moving";
          }
          break;
        case "moving":
          if (f.walkTowards(visit.standX(this.target, f), speed, t, dt)) {
            f.play("reach", t);
            this.phase = "reaching";
          }
          break;
        case "reaching":
          if (f.animationDone) {
            visit.hover(f, this.target);
            this.until = t + holdFor;
            this.phase = "holding";
          }
          break;
        case "holding":
          if (t >= this.until || this.wrappingUp) {
            visit.hover(f, null);
            f.play("reach", t, { reverse: true }); // lower the arm
            this.phase = "lowering";
          }
          break;
        case "lowering":
          if (f.animationDone) {
            f.play("stand", t);
            this.until = t + pauseFor;
            this.phase = "idle";
          }
          break;
      }
      return false;
    },
    // Which bubble to try next (never the one it just left)
    pick(visit) {
      const other = copies && visit.figureNamed(copies);
      if (other?.hovering && other.hovering !== this.target && Math.random() < copyChance)
        return other.hovering;
      const fav = favourite && visit.bubbleNamed(favourite);
      if (fav && fav !== this.target && Math.random() < favouriteChance) return fav;
      const options = visit.bubbles.filter((b) => b !== this.target);
      return options[Math.floor(Math.random() * options.length)];
    },
  };
}

// ---------------------------------------------------------------------------
// Choosing: the state picks one bubble for everyone (visit.choice), from the
// figures' proposals. Each figure then gathers under it; once all have arrived
// the state makes them reach up together.
// ---------------------------------------------------------------------------

// Proposes a bubble (`prefers`, or else the one it touched longest), then
// heads straight to it.
export function lead({ speed = 0.7, prefers = null } = {}) {
  return {
    propose(f, visit) {
      return (prefers && visit.bubbleNamed(prefers)) || visit.mostHoveredBy(f);
    },
    update(f, visit) {
      return f.walkTowards(visit.standX(visit.choice, f), speed, visit.t, visit.dt);
    },
  };
}

// Doesn't propose anything; waits a moment, then joins whatever was chosen.
export function follow({ speed = 1.0, waitFor = 1.0 } = {}) {
  return {
    enter(f, visit) {
      this.startAt = visit.t + waitFor;
    },
    update(f, visit) {
      if (visit.t < this.startAt) return false;
      return f.walkTowards(visit.standX(visit.choice, f), speed, visit.t, visit.dt);
    },
  };
}
