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
Export each figure from Fresco as a transparent PNG and save it in `assets/figures/`:
- `parent.png`, `child.png`

For animation, add more frames and list them in `FIGURES` in `main.js`, e.g.
`frames: ['assets/figures/parent-01.png', 'assets/figures/parent-02.png']`.
They play like a flipbook at `FRAME_RATE`.

## Colour key (from the storyboard)
blue = hovered, green = chosen, red = under threat, grey = shadows
