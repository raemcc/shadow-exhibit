# Shadow Priority Bubbles

Prototype visualisation for my Interaction Design TB1 exhibit (UFCFQ5-30-3) at We The Curious.
A three.js scene of the exhibit room. The projector is a spotlight that projects the priority bubbles onto the wall, and the visitors (hand-drawn figures on flat planes) cast real shadows onto it.

## Run it
It needs a local server (opening index.html directly won't load the modules).

- VS Code: install the **Live Server** extension, right-click `index.html` and choose **Open with Live Server**
- or in a terminal in this folder: `npx serve`

## URL options
- `?view=wide`, `?view=visitor`, `?view=wall` start on a camera view
- `?clean` hides the buttons, for screen recording

## Adding my drawings
Frames live in `assets/figures/` as transparent PNGs, one figure per file, cropped to the same box on every frame
and lined up at the feet (e.g. `parent-walk-01.png` to `parent-walk-06.png`).
They're listed in `FIGURES` in `src/config.js` and play like a flipbook at `FRAME_RATE`: the walk cycle loops while the figure walks in, then the reach frames (`parent-reach-01.png` to `-08`) play once and hold on the last frame.
The code slides the figures across the room, so walk cycles should be walking on the spot.

## Projected content
Hand-drawn assets in `assets/projection/`:
- `bubble.png` is the bubble outline. `bubble-fill.png` is a solid version of the same shape, recoloured in code for each state.
- `spike-01` to `-11`, `badge-01` to `-11` and `infinite-01` to `-11` are the distraction animations.

The **Barrage** button streams distractions at the Family bubble, which turns red.

## Colour key (from the storyboard)
blue = hovered, green = chosen, red = under threat, grey = shadows
