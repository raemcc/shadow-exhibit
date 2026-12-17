// story.js: the storyboard, beat by beat.
//
// Each beat is a few lines that read like the storyboard panel. `await` means
// "wait for this to finish before the next line", so the story runs in order.
// Everything it uses (walking, reaching, bubbles) is built in the other files.

// wait(seconds) pauses the story; beat(n) marks where each beat starts, so
// the controls can jump straight to it (see time.js)
import { wait, beat } from "./time.js";

// Where everyone stands. x = left/right, z = distance from the wall.
// Further from the wall = closer to the projector = bigger shadow.
// These spots were measured so the shadow hands land on the right bubbles.
export const SPOTS = {
  parent: {
    start: { x: -3.6, z: 4.6 }, // in the dark at the left, outside the beam
    arrive: { x: 0.25, z: 4.6 }, // side by side with the child
    explore: { x: 1.3, z: 4.6 }, // left hand reaches Sleep
    together: { x: 0.36, z: 4.6 }, // left hand reaches Family
    watch: { x: 1.2, z: 4.6 }, // to the side, watching the credits (shadow just clear of the text)
    guard: { x: 0.9, z: 4.6 }, // their side, once the barrage starts
    join: { x: 0.4, z: 4.6 }, // left arm reaches across over Family
    leave: { x: 4.6, z: 4.6 }, // off to the right, out of the room
  },
  child: {
    start: { x: -4.1, z: 4.6 },
    arrive: { x: -0.45, z: 4.6 }, // in line with the parent: small shadow
    stepBack: { x: -0.5, z: 5.6 }, // closer to the projector: shadow grows
    explore: { x: -1.3, z: 5.6 }, // right hand reaches Hobby
    together: { x: -0.38, z: 4.6 }, // back in line with the parent; right hand reaches Family
    watch: { x: -1.2, z: 4.6 },
    guard: { x: -0.9, z: 4.6 }, // their side, once the barrage starts
    guardBack: { x: -0.9, z: 5.8 }, // steps back: shadow grows
    join: { x: -0.29, z: 6.6 }, // further back still, arms wide, right hand meets the parent's
    regroup: { x: -0.3, z: 4.6 }, // back in line beside the parent before leaving
    leave: { x: 3.9, z: 4.6 }, // off to the right, staying in line with the parent
  },
};

// Shorthand: walk someone to one of their spots
const goTo = (figure, spot, speed) =>
  figure.walkTo(SPOTS[figure.name][spot].x, SPOTS[figure.name][spot].z, { speed });

export async function playStory({ wall, parent, child }) {
  beat(1);
  // ---- Beat 1: Arrive ----------------------------------------------------
  // The wall is blank. They walk in side by side and stop in line with each
  // other, so the child's shadow is noticeably smaller than the parent's.
  await wait(1);
  await Promise.all([
    goTo(parent, "arrive", 1),
    wait(0.3).then(() => goTo(child, "arrive", 1)),
  ]);

  // They notice their shadows on the wall
  await wait(0.5);
  parent.say("Wow, look, you can see our shadows!");
  await wait(2.8);

  // Once they're standing in front of it, the wall wakes up:
  // the priority bubbles drift on one by one.
  await wait(0.6);
  wall.showHint("Choose your priority to begin...", "#ffffff");
  await wall.showBubbles();
  await wait(0.6);

  // The child steps back towards the projector and their shadow grows.
  await goTo(child, "stepBack", 0.7);
  await wait(0.6);

  beat(2);
  // ---- Beat 2: Reach out -------------------------------------------------
  // They step apart and each tries it on their own. The parent reaches up with
  // their left hand (Sleep turns blue); the child reaches up with both hands
  // (Hobby turns blue).
  await Promise.all([goTo(parent, "explore", 0.9), goTo(child, "explore", 0.8)]);
  await wait(0.3);
  parent.reachUp();
  await wait(1.2);
  child.reachUp({ bothHands: true });
  await wait(0.8);
  child.say("Look, it turns blue when I touch it!", 3);
  await wait(3 + 2); // their line, then hold for a couple more seconds

  // A hint appears on the wall, and the parent picks up on it
  wall.showHint("Hint: try choosing one together");
  await wait(2);
  parent.say("Let's try touching the same one!");
  await wait(1.5);
  parent.reachDown();
  child.reachDown();
  await wait(1);

  beat(3);
  // ---- Beat 3: Agree -----------------------------------------------------
  // They realise they can touch one together. They walk into the centre, the
  // child coming back in line with the parent, and both reach for Family.
  // Holding it fills the ring; when it's full, Family turns green and the other
  // bubbles disappear.
  await Promise.all([goTo(parent, "together", 0.8), goTo(child, "together", 0.8)]);
  await wait(0.4);
  child.reachUp();
  await wait(0.5);
  parent.reachUp();
  await wall.waitForChoice(); // the story waits here until the ring is full
  wall.hideHint();
  await wait(0.8);
  parent.reachDown();
  child.reachDown();
  await wait(1);

  // They step out to the sides to watch (just far enough that their shadows
  // don't block the text), while Family fades and turns grey and the message
  // fades in as one justified block in the middle of the wall, stays long
  // enough to read, then fades out. Then Family's colour comes back.
  goTo(parent, "watch", 1);
  goTo(child, "watch", 1);
  await wall.rollCredits([
    "Every day, our attention gets pulled in a hundred directions.",
    "Notifications. Badges. Endless feeds. Always being reachable.",
    "Each one is small. Together, they become noise.",
    "And in all that noise, it's easy to lose sight",
    "of what matters most.",
  ]);

  // Then Family glides to the centre of the wall and grows
  wall.focusChoice();
  await wait(2);

  beat(4);
  // ---- Beat 4: Barrage ---------------------------------------------------
  // Distractions start streaming in from every side at Family. It stays green
  // until the first one hits it, then turns red. They step back to either
  // side to watch, leaving a gap in the middle.
  wall.startBarrage();
  await Promise.all([goTo(parent, "guard", 0.9), goTo(child, "guard", 0.9)]);
  await wait(1);

  beat(5);
  // ---- Beat 5: Struggle --------------------------------------------------
  // Panic: each shuffling about on their own side with no plan, switching
  // between one arm and both arms up as they try to swat things away.
  // There's a gap between them, so lots get through and Family shrinks.
  parent.reachUp({ bothHands: true });
  child.reachUp();
  await wait(0.6);
  // each step: where they shuffle to, and whether they switch arms first
  // (null = keep the arms as they are)
  const struggle = [
    { px: 0.6, cx: -1.1, parent: null, child: null },
    { px: 1.1, cx: -0.6, parent: "one", child: "both" },
    { px: 0.7, cx: -1.0, parent: null, child: "one" },
    { px: 1.0, cx: -0.8, parent: "both", child: "both" },
  ];
  for (const step of struggle) {
    if (step.parent) parent.switchArms({ bothHands: step.parent === "both" });
    if (step.child) child.switchArms({ bothHands: step.child === "both" });
    await Promise.all([
      parent.walkTo(step.px, 4.6, { speed: 0.7, shuffle: true }),
      child.walkTo(step.cx, 4.6, { speed: 0.7, shuffle: true }),
    ]);
    await wait(0.4);
  }

  beat(6);
  // ---- Beat 6: Cooperate -------------------------------------------------
  // The child steps back towards the projector: their shadow grows and
  // covers more. That's the moment they realise they need to work together.
  await child.walkTo(SPOTS.child.guardBack.x, SPOTS.child.guardBack.z, { speed: 0.6, shuffle: true });
  child.say("Whoa, my shadow got bigger!");
  await wait(2.6);
  parent.say("I think we need to work together!");
  await wait(2.2);

  // They join up: the child steps further back with arms wide, the parent
  // comes in and reaches across, and their hands meet over Family.
  // Their bodies wall off the sides and their arms make a roof.
  await Promise.all([
    child.walkTo(SPOTS.child.join.x, SPOTS.child.join.z, { speed: 0.7, shuffle: true }),
    parent.walkTo(SPOTS.parent.join.x, SPOTS.parent.join.z, { speed: 0.7, shuffle: true }),
  ]);
  parent.reachUp(); // one arm, reaching across to the child's hand
  await wait(0.8);

  // While they hold the barrier together, Family turns green again and grows
  // back to full size, even though the distractions are still coming.
  wall.protect();
  child.say("Look, we're joined up!");
  await wait(5);

  beat(7);
  // ---- Beat 7: Protected -------------------------------------------------
  // The barrage gives up and stops, and the wall names the tricks they
  // just blocked.
  wall.stopBarrage();
  await wait(2.5);
  wall.showMessage([
    "Badges. Endless scrolling. Constant availability.",
    "You blocked these distractions together",
  ]);
  await wait(5);

  beat(8);
  // ---- Beat 8: Leave -----------------------------------------------------
  // They lower their arms, the child walks back in line beside the parent,
  // and they walk off to the right together; the wall resets for the next pair.
  parent.reachDown();
  child.reachDown();
  await wait(1);
  await goTo(child, "regroup", 0.9);
  await wait(0.4);
  parent.say("You did so well on that!");
  wall.reset();
  await Promise.all([goTo(parent, "leave", 0.9), goTo(child, "leave", 0.9)]);
}
