import { useFrame } from '@react-three/fiber'
import { useLayoutEffect } from 'react'
import { restart, step } from '../experiment/simulation.ts'
import { carrierTurn } from '../experiment/wave.ts'
import { clearScreen, currentSettings, simulation } from '../simulation.ts'
import { useExperiment } from '../store.ts'
import { setBench, setBenchTime, setLightColour, setPackets, setRippleTurn } from './light.ts'

// The most a frame moves the bench on, in seconds, so that the first frame after a hidden tab doesn't leap it ahead
const maxFrameTime = 0.1
// The step's place among the frame's callbacks. R3F calls them from the lowest priority up, and only a positive one
// takes over the drawing, so a negative one steps the bench before any part reads it in the same frame
const stepPriority = -1

// Runs the bench by each frame's time, and keeps the shaders' shared uniforms in step with it
export function Simulator() {
  // A layout effect, so the light has its colour and the wave its bench before the first frame draws them. A new bench
  // starts again from nothing, in its light's colour. Switching the detector wipes the screen, and the photons already
  // past the slits land on the fresh one, which is right, since they passed before the switch
  useLayoutEffect(() => {
    const { apparatus } = useExperiment.getState()
    setLightColour(apparatus.wavelength)
    setBench(apparatus)
    return useExperiment.subscribe((state, previous) => {
      if (state.apparatus !== previous.apparatus) {
        restart(simulation)
        setLightColour(state.apparatus.wavelength)
        setBench(state.apparatus)
      }
      if (state.detector !== previous.detector) clearScreen()
    })
  }, [])

  // Each frame the bench is stepped, then the shaders are given its time, the turn of the ripples every packet shares,
  // and the numbers each photon in flight is drawn from
  useFrame((_state, delta) => {
    const settings = currentSettings()
    if (useExperiment.getState().playing) step(simulation, settings, Math.min(delta, maxFrameTime), Math.random)
    setBenchTime(simulation.time)
    setRippleTurn(carrierTurn(settings.apparatus, simulation.time))
    setPackets(simulation.photons, simulation.time)
  }, stepPriority)

  return null
}
