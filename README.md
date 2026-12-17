# Shadow Priority Bubbles

Prototype visualisation for my Interaction Design TB1 exhibit (UFCFQ5-30-3) at We The Curious.
A three.js scene of the exhibit room. The projector is a spotlight that projects the priority bubbles onto the wall, and the visitors (hand-drawn figures on flat planes) cast real shadows onto it.

## Run it
It needs a local server (opening index.html directly won't load the modules).

- VS Code: install the **Live Server** extension, right-click `index.html` and choose **Open with Live Server**
- or in a terminal in this folder: `npx serve`

**Live:** https://raemcc.github.io/shadow-exhibit/

Controls: the bar at the bottom jumps to any of the 8 storyboard beats (it fast-forwards there behind a black screen).
Keys: **Space** restart, **Left/Right** previous/next beat, **1-8** jump to a beat, **H** hand-tracking dots, **C** hide/show the controls.
Add `?clean` to the address to start with the controls and cursor hidden, for recording. The earlier prototype is on the [`prototype`](https://github.com/raemcc/shadow-exhibit/tree/prototype) branch.

## Code
- `main.js` sets up the scene, `story.js` plays the visit beat by beat
- `room.js`, `projector.js`, `wall.js` are the room, the spotlight projector and the projected bubbles
- `figure.js` is one visitor, `speech.js` their speech bubbles, `images.js` recolours and thickens the drawings

## Adding my drawings
Frames live in `assets/figures/` as transparent PNGs, one figure per file, cropped to the same box on every frame
and lined up at the feet (e.g. `parent-walk-01.png` to `parent-walk-06.png`).
They play like a flipbook (`FPS` in `figure.js`). The code slides the figures across the room, so walk cycles should be walking on the spot.

## Projected content
Hand-drawn assets in `assets/projection/`:
- `bubble.png` is the bubble outline. `bubble-fill.png` is a solid version of the same shape, recoloured in code for each state.
- `spike-01` to `-11`, `badge-01` to `-11` and `infinite-01` to `-11` are the distraction animations.

During the barrage beat, distractions stream at the Family bubble, which turns red.

## Colour key (from the storyboard)
blue = hovered, green = chosen, red = under threat, grey = shadows
