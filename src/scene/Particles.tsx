import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useRef } from 'react'
import { InstancedBufferAttribute, Mesh, PlaneGeometry, type Group } from 'three'
import {
  maxInFlight,
  particleAcross,
  particleAlong,
  particleFlying,
  particleHeight,
} from '../experiment/simulation.ts'
import { simulation } from '../simulation.ts'
import { beamHeight } from './layout.ts'
import { headAttribute, particleMaterial, tailAttribute } from './particleMaterial.ts'

// How far back along its flight a particle's streak reaches, as the time it took to fly that far, in seconds. Near
// the slit the streak is shorter, since it reaches back no further than where the flight began
const trailTime = 0.1

// The particles and the numbers they are drawn from, written each frame
interface Flight {
  particles: Mesh
  heads: InstancedBufferAttribute
  tails: InstancedBufferAttribute
  headNumbers: Float32Array
  tailNumbers: Float32Array
}

// The measured photons in flight, each a bright point flying straight from the point in the slit it was found at to
// where it lands on the screen, from the moment its wave begins to collapse there
export function Particles() {
  const group = useRef<Group>(null)
  const flight = useRef<Flight | null>(null)

  // A layout effect, so the particles are in the scene before the first frame is drawn
  useLayoutEffect(() => {
    const holder = group.current
    if (!holder) return undefined
    // One particle's quad, a unit across, drawn once for each particle. A mesh rather than a sprite, because a sprite
    // is typed to take the classic sprite material alone. It is the particles' own, as it carries their attributes
    const quad = new PlaneGeometry(1, 1)
    const headNumbers = new Float32Array(maxInFlight * 4)
    const tailNumbers = new Float32Array(maxInFlight * 3)
    const heads = new InstancedBufferAttribute(headNumbers, 4)
    const tails = new InstancedBufferAttribute(tailNumbers, 3)
    quad.setAttribute(headAttribute, heads)
    quad.setAttribute(tailAttribute, tails)
    const material = particleMaterial()
    const particles = new Mesh(quad, material)
    particles.count = 0
    // The particles are placed in the shader, far from the mesh's own place, so it is neither culled nor picked
    particles.frustumCulled = false
    particles.raycast = () => undefined
    holder.add(particles)
    flight.current = { particles, heads, tails, headNumbers, tailNumbers }
    return () => {
      flight.current = null
      holder.remove(particles)
      material.dispose()
      quad.dispose()
    }
  }, [])

  // Writes where each flying particle's head and its streak's tail are this frame. Only those flying are written, so
  // none of the placeholders of a photon whose fate is not yet settled reaches the GPU
  useFrame(() => {
    const made = flight.current
    if (!made) return
    const { particles, heads, tails, headNumbers, tailNumbers } = made
    const { photons, time } = simulation
    const tailTime = time - trailTime
    let flying = 0
    for (let i = 0; i < photons.length && flying < maxInFlight; i++) {
      const photon = photons[i]
      if (!particleFlying(photon, time)) continue
      const head = flying * 4
      headNumbers[head] = particleAcross(photon, time)
      headNumbers[head + 1] = beamHeight + particleHeight(photon, time)
      headNumbers[head + 2] = -particleAlong(photon, time)
      headNumbers[head + 3] = photon.collapseAt
      // The helpers hold a particle at its slit before its flight, so a streak never reaches back past it
      const tail = flying * 3
      tailNumbers[tail] = particleAcross(photon, tailTime)
      tailNumbers[tail + 1] = beamHeight + particleHeight(photon, tailTime)
      tailNumbers[tail + 2] = -particleAlong(photon, tailTime)
      flying++
    }
    particles.count = flying
    if (flying === 0) return
    heads.needsUpdate = true
    tails.needsUpdate = true
  })

  return <group ref={group} />
}
