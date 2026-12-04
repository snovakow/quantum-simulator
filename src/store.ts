import { create } from 'zustand'
import { defaultApparatus, type Apparatus } from './experiment/bench.ts'

// How the experiment is being run, which the panel, the HUD and the scene share. What changes every frame is not
// here: the views read the simulation itself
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
}

// The experiment as the page opens on it: unobserved and running, two photons a second, on the bench as it is first
// set up
export const useExperiment = create<ExperimentState>()((set, get) => ({
  detector: false,
  playing: true,
  rate: 2,
  apparatus: defaultApparatus,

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
}))
