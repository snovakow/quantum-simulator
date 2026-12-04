import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useRef } from 'react'
import type { Mesh } from 'three'
import { simulation } from '../simulation.ts'
import { useExperiment } from '../store.ts'
import { anodised } from './hardware.ts'
import { createDetectorLamp, createStatusLight, longAgo, setDetectorLights } from './lamps.ts'
import { place, plateTop } from './layout.ts'

// A sensor head's housing: its size across the bench, up and along, sitting on the plate's top edge and straddling
// the plate, so that nothing of it hangs below the plate's top
const headWidth = 0.3
const headHeight = 0.15
const headDepth = 0.26
// The lamp on the head's top, a dome half sunk into it
const lampRadius = 0.05
// The status light on the head's top: a small bead toward one corner, on the source's side
const statusRadius = 0.025
const statusAcross = 0.09
const statusAlong = -0.08
// How many sides the lamp and the status light are drawn with
const roundSides = 24

interface HeadProps {
  // Which slit the head is over: -1 for the left one, 1 for the right
  side: -1 | 1
  // How far apart the slits' centres are, which sets where the head stands across the bench
  slitSeparation: number
}

// A sensor head over one slit, with a lamp that flashes when a photon is found there and a status light that shows
// the detector is on
function Head({ side, slitSeparation }: HeadProps) {
  const lamp = useRef<Mesh>(null)
  const status = useRef<Mesh>(null)
  const parts = useRef<ReturnType<typeof createDetectorLamp>>(null)
  const across = (side * slitSeparation) / 2

  // A layout effect, so the lamp and the status light have their materials before the first frame draws them
  useLayoutEffect(() => {
    const made = createDetectorLamp()
    const statusLight = createStatusLight()
    parts.current = made
    if (lamp.current) lamp.current.material = made.material
    if (status.current) status.current.material = statusLight
    return () => {
      parts.current = null
      made.material.dispose()
      statusLight.dispose()
    }
  }, [])

  // The lamp flashes from the last moment a photon was found at its slit. Before any has been, the bench has no such
  // moment, so the head writes one long ago in its place
  useFrame(() => {
    const found = side < 0 ? simulation.foundAt.left : simulation.foundAt.right
    if (parts.current) parts.current.found.value.x = Number.isFinite(found) ? found : longAgo
  })

  return (
    <group position={place(0, across, plateTop)}>
      <mesh position-y={headHeight / 2} material={anodised} castShadow receiveShadow>
        <boxGeometry args={[headWidth, headHeight, headDepth]} />
      </mesh>
      <mesh ref={lamp} position-y={headHeight}>
        <sphereGeometry args={[lampRadius, roundSides, roundSides / 2]} />
      </mesh>
      <mesh ref={status} position={[statusAcross, headHeight, -statusAlong]}>
        <sphereGeometry args={[statusRadius, roundSides / 2, roundSides / 4]} />
      </mesh>
    </group>
  )
}

// The detector at the slits: a sensor head over each slit, on the plate's top edge, always there and moving with the
// slits. Off, the heads are dark. On, each shows a steady status light, and finds each photon at one slit or the
// other, whose lamp then flashes in the light's colour
export function Detectors() {
  const detector = useExperiment((s) => s.detector)
  const slitSeparation = useExperiment((s) => s.apparatus.slitSeparation)

  // The heads' lights follow the detector's switch
  useLayoutEffect(() => setDetectorLights(detector), [detector])

  return (
    <>
      <Head side={-1} slitSeparation={slitSeparation} />
      <Head side={1} slitSeparation={slitSeparation} />
    </>
  )
}
