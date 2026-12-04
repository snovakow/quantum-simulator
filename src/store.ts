import { create } from 'zustand'
import { defaultApparatus, type Apparatus } from './experiment/bench.ts'

// The pictures the page can show: both at once, or either alone
export const views = ['both', 'scene', 'diagram'] as const
export type View = (typeof views)[number]

// How the experiment is being run, and how it is shown, which the panel, the HUD, the scene and the diagram share.
// What changes every frame is not here: the views read the simulation itself
interface ExperimentState {
  // Whether the detector at the slits is on, which is what settles how each photon behaves
  detector: boolean
  // Whether time is running
  playing: boolean
  // Photons leaving the source each second
  rate: number
  // The slits' spacing and the light's wavelength. A new object whenever either changes, and the same one otherwise,
  // so that comparing it with the last says whether the bench has changed
  apparatus: Apparatus
  // Which of the pictures the page shows
  view: View

  // Switches the detector at the slits on or off
  setDetector: (detector: boolean) => void
  // Starts or stops time
  setPlaying: (playing: boolean) => void
  // Sets how many photons leave the source each second
  setRate: (rate: number) => void
  // Sets the distance between the slits' centres, in bench units
  setSlitSeparation: (slitSeparation: number) => void
  // Sets the light's wavelength, in nanometres
  setWavelength: (wavelength: number) => void
  // Shows both pictures, or either alone
  setView: (view: View) => void
}

// The experiment as the page opens on it: unobserved and running, one photon a second, so that each photon's wave can
// be followed on its own from the source to the screen, on the bench as it is first set up, with both pictures showing
export const useExperiment = create<ExperimentState>()((set, get) => ({
  detector: false,
  playing: true,
  rate: 1,
  apparatus: defaultApparatus,
  view: 'both',

  setDetector: (detector) => set({ detector }),
  setPlaying: (playing) => set({ playing }),
  setRate: (rate) => set({ rate }),
  setSlitSeparation: (slitSeparation) => {
    const { apparatus } = get()
    if (slitSeparation !== apparatus.slitSeparation) set({ apparatus: { ...apparatus, slitSeparation } })
  },
  setWavelength: (wavelength) => {
    const { apparatus } = get()
    if (wavelength !== apparatus.wavelength) set({ apparatus: { ...apparatus, wavelength } })
  },
  setView: (view) => set({ view }),
}))
