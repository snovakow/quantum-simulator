import { Barrier } from './Barrier.tsx'
import { Bench } from './Bench.tsx'
import { Camera } from './Camera.tsx'
import { Detectors } from './Detectors.tsx'
import { Glow } from './Glow.tsx'
import { Hits } from './Hits.tsx'
import { Particles } from './Particles.tsx'
import { Room } from './Room.tsx'
import { Screen } from './Screen.tsx'
import { Simulator } from './Simulator.tsx'
import { Source } from './Source.tsx'
import { Wave } from './Wave.tsx'

// The experiment in 3D: the bench's simulation, which steps first each frame; the room and the table; the apparatus
// in the order a photon meets it; the experiment's light over the apparatus; the camera's controls; and the glow,
// which draws the frame
export function Scene() {
  return (
    <>
      <Simulator />
      <Room />
      <Bench />
      <Source />
      <Barrier />
      <Detectors />
      <Screen />
      <Wave />
      <Hits />
      <Particles />
      <Camera />
      <Glow />
    </>
  )
}
