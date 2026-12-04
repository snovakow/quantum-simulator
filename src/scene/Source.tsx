import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useRef } from 'react'
import { type Mesh } from 'three'
import { sourceDistance } from '../experiment/bench.ts'
import { simulation } from '../simulation.ts'
import { anodised } from './hardware.ts'
import { createSourceRing } from './lamps.ts'
import { beamHeight, place } from './layout.ts'

// The laser's front: its aperture is on the optical axis at the source, and its round collar reaches this far behind
// it
const aperture = -sourceDistance
const collarLength = 0.12
const collarRadius = 0.13
// The ring that glows round the collar's front edge, standing proud of the collar all round so that it shows from
// behind the laser as well as from the slits, and the dark aperture inside it, a hair in front of the collar's face
const ringRadius = collarRadius
const ringTube = 0.022
const apertureRadius = 0.07
const apertureInset = 0.002
// The laser's body, a square housing behind its collar: how long it is and half its side
const bodyLength = 1.1
const bodyHalfSide = 0.17
const bodyMiddle = aperture - collarLength - bodyLength / 2
// The clamp the body sits in: how far it reaches past the body's sides, how tall it is, and how long, with its top
// against the body's underside, measured up from the table's top
const clampOverhang = 0.04
const clampHeight = 0.1
const clampLength = 0.55
const clampTop = beamHeight - bodyHalfSide
// The post under the clamp, and the wider holder it stands in, measured up from the table's top
const postRadius = 0.045
const holderRadius = 0.07
const holderTop = 0.5
// The base plate bolted to the table: its size across, up and along
const baseWidth = 0.45
const baseHeight = 0.04
const baseLength = 0.55
// How many sides round parts are drawn with
const roundSides = 32

// The source: a laser module on a post at the near end of the bench, its aperture on the axis facing the slits. The
// ring round the aperture glows in the light's colour and flashes as each photon leaves
export function Source() {
  const ring = useRef<Mesh>(null)
  const parts = useRef<ReturnType<typeof createSourceRing>>(null)

  // A layout effect, so the ring has its material before the first frame draws it
  useLayoutEffect(() => {
    const made = createSourceRing()
    parts.current = made
    if (ring.current) ring.current.material = made.material
    return () => {
      parts.current = null
      made.material.dispose()
    }
  }, [])

  // The ring flashes from the moment the newest photon left. With none in flight it keeps the last moment it had,
  // whose flash is over
  useFrame(() => {
    const { photons } = simulation
    if (parts.current && photons.length > 0) parts.current.left.value.x = photons[photons.length - 1].emittedAt
  })

  return (
    <group>
      <mesh ref={ring} position={place(aperture, 0, 0)}>
        <torusGeometry args={[ringRadius, ringTube, 12, 2 * roundSides]} />
      </mesh>
      <mesh position={place(aperture + apertureInset, 0, 0)} rotation-y={Math.PI} material={anodised}>
        <circleGeometry args={[apertureRadius, roundSides]} />
      </mesh>
      <mesh
        position={place(aperture - collarLength / 2, 0, 0)}
        rotation-x={Math.PI / 2}
        material={anodised}
        castShadow
        receiveShadow
      >
        <cylinderGeometry args={[collarRadius, collarRadius, collarLength, roundSides]} />
      </mesh>
      <mesh position={place(bodyMiddle, 0, 0)} material={anodised} castShadow receiveShadow>
        <boxGeometry args={[2 * bodyHalfSide, 2 * bodyHalfSide, bodyLength]} />
      </mesh>
      <mesh
        position={place(bodyMiddle, 0, clampTop - clampHeight / 2 - beamHeight)}
        material={anodised}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[2 * (bodyHalfSide + clampOverhang), clampHeight, clampLength]} />
      </mesh>
      <mesh
        position={place(bodyMiddle, 0, (holderTop + clampTop - clampHeight) / 2 - beamHeight)}
        material={anodised}
        castShadow
        receiveShadow
      >
        <cylinderGeometry args={[postRadius, postRadius, clampTop - clampHeight - holderTop, roundSides]} />
      </mesh>
      <mesh position={place(bodyMiddle, 0, holderTop / 2 - beamHeight)} material={anodised} castShadow receiveShadow>
        <cylinderGeometry args={[holderRadius, holderRadius, holderTop, roundSides]} />
      </mesh>
      <mesh position={place(bodyMiddle, 0, baseHeight / 2 - beamHeight)} material={anodised} castShadow receiveShadow>
        <boxGeometry args={[baseWidth, baseHeight, baseLength]} />
      </mesh>
    </group>
  )
}
