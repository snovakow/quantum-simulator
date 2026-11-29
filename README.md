# Quantum Simulator

**TypeScript + React + three.js + React Three Fiber + Vite**

A browser app, now being set up, that will show the two-slit experiment: light sent one photon at a time through two slits, each photon a wave until it is found. So far the app shell runs a starter scene, a box spinning over a grid, which can be orbited by dragging, and hovered and clicked. Beside it is the simulation the pictures will be drawn from, which settles what each photon does and has tests of its own.

## Running it locally

You'll need [Node.js](https://nodejs.org) 22.12 or later, which Vite 8 needs. Then, in a clone of this repository:

```sh
npm install
npm run dev
```

and open the address it prints.

## Scripts

- `npm run dev` serves the app, with hot reload
- `npm run build` type-checks, then makes the production build in `dist/`
- `npm run preview` serves that build
- `npm run lint` runs Oxlint with its type-aware rules, and `npm run lint:fix` applies its fixes
- `npm run typecheck` type-checks on its own
- `npm test` runs the simulation's tests, with Node's own test runner

## Stack

| | |
| --- | --- |
| [TypeScript](https://www.typescriptlang.org) | Strict types across the whole app |
| [React](https://react.dev) | Components and state |
| [three.js](https://threejs.org) | Rendering |
| [React Three Fiber](https://r3f.docs.pmnd.rs) | The three.js scene, written as React components |
| [Vite](https://vite.dev) | The dev server and the production build |

Around them are drei's helpers, leva for control panels, zustand for app state, and Oxlint for linting.
