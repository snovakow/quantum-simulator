# Quantum Simulator

**TypeScript + React + three.js + React Three Fiber + Vite + WebGPU**

Quantum Simulator is the two-slit experiment in the browser, in 3D and as a diagram. A laser on an optical bench sends light one photon at a time towards a barrier with two slits, and a screen behind it records where each one lands. Every photon leaves as a wave. Left unobserved, it passes through both slits, interferes with itself, and lands where the two waves reinforce, so stripes build up on the screen one dot at a time. With a detector at the slits, each photon is found at one slit or the other and carries on as a particle, and the screen shows the two slits instead.

The same experiment is drawn twice at once, as a realistic scene and as a labelled diagram, both from the one simulation, so they always tell the same story.

## What it shows

Each photon's wave is drawn as light spreading over the bench: rings leave the laser, both slits light up as the wave reaches them, and two sets of rings leave the slits and overlap into bright beams with dark lines between them. Where the wave meets the screen, it stands there as upright bands. Then it collapses: it shrinks to the one point where the photon is found, and a dot is left on the screen. The dots gather where the bands were brightest, which is the interference pattern.

Switch the detector on and the story changes at the slits. As each wave reaches them, the detector's lamp flashes over the slit where the photon is found, the wave drains into that slit and the other goes dark, and a particle flies straight on to the screen. The dots now pile up in two bands, one behind each slit.

Three simplifications keep it readable:

- The wave is drawn enormously longer than real light's, so that its ripples can be seen across the bench.
- Each photon is its own wave and interferes only with itself, so the page adds up the photons' light and never their waves.
- The two sharp bands with the detector on are the simplified picture. Real photons measured at a slit still spread out from it.

## The diagram

The diagram is the textbook figure of the same moment, seen from above: the source at the left, the barrier with its two slits in the middle, and the screen at the right. Each wave is drawn as the arcs of its crests, spreading from the source and then, unobserved, from both slits at once, so the two families of arcs cross behind the barrier. When a wave collapses, its arcs fade away everywhere but the point where the photon is found, and a dot marks it. With the detector on, the detector's mark lights up at the slit where the photon is found, and the photon carries on as a dot along a straight line.

Faint dashed lines explain the pattern: from between the slits to each bright stripe with the detector off, and from the source through each slit to its band with it on. Beside the screen, a histogram of where the photons have landed grows over the curve the experiment predicts.

## Controls

The bar along the bottom runs the experiment:

- **Detector at the slits** switches the measurement on and off. Switching it clears the screen for the new pattern. The few photons whose waves had already reached the slits still land where they were headed, so the first dots after a switch can belong to the old pattern.
- **Pause** stops time, and **Resume** starts it again.
- **Fire 500** lands 500 photons at once, to fill the screen without waiting.
- **Clear** wipes the screen.

Beside them, the counts show how many photons have landed and, with the detector on, how many were found at each slit. The caption above says what is happening in a sentence.

The switch at the top chooses what the page shows: **Both**, the scene with the diagram beside it; **3D**, the scene alone; or **Diagram**, the diagram filling the window.

The panel at the top right sets up the bench: **Rate**, how many photons leave the laser each second; **Wavelength**, the light's colour; and **Slit separation**, how far apart the slits are. Changing the wavelength or the slits starts the bench again, and the stripes' spacing follows them.

Drag to turn the view around the bench, and scroll or pinch to zoom.

## Running it locally

You need [Node.js](https://nodejs.org) 22.12 or later, and a browser with WebGPU or WebGL 2. Then, in a clone of this repository, run `npm install`, followed by `npm run dev`, and open the address it prints.

The scene draws with WebGPU where the browser has it, and with WebGL 2 elsewhere. Adding `?webgl` to the address draws with WebGL 2 anyway, to compare the two. The browser's console says which of the two is drawing.

## Scripts

- `npm run dev` serves the app, with hot reload
- `npm run build` type-checks, then makes the production build in `dist/`
- `npm run preview` serves that build
- `npm run lint` runs Oxlint with its type-aware rules, and `npm run lint:fix` applies its fixes
- `npm run typecheck` type-checks on its own
- `npm test` runs the tests, with Node's own test runner

## Stack

| | |
| --- | --- |
| [TypeScript](https://www.typescriptlang.org) | Strict types across the whole app |
| [React](https://react.dev) | Components and state for the scene, the diagram and the controls |
| [three.js](https://threejs.org) | Rendering, with its WebGPU renderer and shaders written in its node language |
| [React Three Fiber](https://r3f.docs.pmnd.rs) | The three.js scene, written as React components |
| [Vite](https://vite.dev) | The dev server and the production build |
| [WebGPU](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API) | The GPU API three.js renders with, falling back to WebGL 2 in browsers without it |

Around them are drei's helpers, a leva control panel, zustand for app state, and Oxlint for linting.
