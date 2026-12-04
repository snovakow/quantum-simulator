import { useControls } from 'leva'
import { useExperiment } from './store.ts'

// What leva tells a control's onChange about the change: initial as it builds or rebuilds the control, and fromPanel
// when the value was picked in the panel rather than set from code
interface ChangeContext {
  initial: boolean
  fromPanel: boolean
}

// Passes a number picked in the panel on to the store. leva also calls onChange as it builds a control, with the
// value it starts from, and whenever code sets one, so only an edit made in the panel itself is passed on, and values
// flow one way, from the panel into the store
function picked(setter: (value: number) => void) {
  return (value: unknown, _path: string, context: ChangeContext) => {
    if (!context.initial && context.fromPanel && typeof value === 'number') setter(value)
  }
}

// The sliders that set up the bench: how fast photons leave the source, the light's wavelength and the slits' spacing.
// Each starts at the store's value, so the defaults are set in one place, and only its first value counts, as the
// panel reads its starting values once
export function Panel() {
  const rate = useExperiment((s) => s.rate)
  const wavelength = useExperiment((s) => s.apparatus.wavelength)
  const slitSeparation = useExperiment((s) => s.apparatus.slitSeparation)

  useControls({
    rate: {
      label: 'Rate',
      hint: 'Photons leaving the source each second',
      value: rate,
      min: 0.5,
      max: 6,
      step: 0.5,
      onChange: picked((value) => useExperiment.getState().setRate(value)),
    },
    wavelength: {
      label: 'Wavelength',
      hint: "The light's wavelength in nanometres, which sets its colour and the fringes' spacing",
      value: wavelength,
      min: 400,
      max: 700,
      step: 10,
      onChange: picked((value) => useExperiment.getState().setWavelength(value)),
    },
    slitSeparation: {
      label: 'Slit separation',
      hint: "The distance between the slits' centres",
      value: slitSeparation,
      min: 0.8,
      max: 2,
      step: 0.1,
      onChange: picked((value) => useExperiment.getState().setSlitSeparation(value)),
    },
  })

  return null
}
