import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useRef } from 'react'
import { InstancedBufferAttribute, Mesh, PlaneGeometry, type Group } from 'three'
import { hitCapacity } from '../experiment/simulation.ts'
import { simulation } from '../simulation.ts'
import { dotMaterial, hitAttribute } from './dotMaterial.ts'
import { firstToCopy, ringStretches, type Stretch } from './hitRing.ts'

// The numbers each dot takes in its attribute: how far across the screen it is, how high, and when it landed
const hitNumbers = 3

// The dots and the copy of the screen's hits they are drawn from, kept in step with the simulation frame by frame
interface Copy {
  dots: Mesh
  // The hits, as the GPU takes them, slot for slot with the simulation's own
  hits: InstancedBufferAttribute
  numbers: Float32Array
  // How many of the hits written since the screen was last wiped have been copied, and which wipe that was
  copied: number
  wipes: number
  // The first hit copied whose numbers may not have reached the GPU yet. Three sends a changed attribute only as it
  // draws it, so while the scene isn't drawn the changes pile up, and are all sent when it next is
  unsent: number
  // The stretches of the array to send, filled in place each time
  stretches: [Stretch, Stretch]
}

// The dots on the screen, one where each photon has landed: up to as many as the screen keeps, the newest taking the
// oldest's place once it is full
export function Hits() {
  const group = useRef<Group>(null)
  const copy = useRef<Copy | null>(null)

  // A layout effect, so the dots are in the scene before the first frame is drawn
  useLayoutEffect(() => {
    const holder = group.current
    if (!holder) return undefined
    // One dot's quad, a unit across, drawn once for each dot. A mesh rather than a sprite, because a sprite is typed
    // to take the classic sprite material alone. It is the dots' own, as it carries their attribute
    const quad = new PlaneGeometry(1, 1)
    const numbers = new Float32Array(hitCapacity * hitNumbers)
    const hits = new InstancedBufferAttribute(numbers, hitNumbers)
    quad.setAttribute(hitAttribute, hits)
    const material = dotMaterial()
    const dots = new Mesh(quad, material)
    dots.count = 0
    // The dots are placed in the shader, far from the mesh's own place, so it is neither culled nor picked
    dots.frustumCulled = false
    dots.raycast = () => undefined
    holder.add(dots)
    // No wipe has been seen yet, so the first frame starts the copy from the screen's first hit
    copy.current = {
      dots,
      hits,
      numbers,
      copied: 0,
      wipes: -1,
      unsent: 0,
      stretches: [
        { start: 0, count: 0 },
        { start: 0, count: 0 },
      ],
    }
    return () => {
      copy.current = null
      holder.remove(dots)
      material.dispose()
      quad.dispose()
    }
  }, [])

  // Copies the hits written since the last frame, and sends the GPU only the stretches of the array they changed
  useFrame(() => {
    const kept = copy.current
    if (!kept) return
    const { dots, hits, numbers, stretches } = kept
    const { written, wipes } = simulation
    // A wiped screen starts the copy again from its first hit
    if (wipes !== kept.wipes || written < kept.copied) {
      kept.wipes = wipes
      kept.copied = 0
      kept.unsent = 0
    }
    dots.count = Math.min(written, hitCapacity)
    if (written === kept.copied) return
    const first = firstToCopy(kept.copied, written, hitCapacity)
    const { across, height, at } = simulation.hits
    for (let i = first; i < written; i++) {
      const slot = i % hitCapacity
      const offset = slot * hitNumbers
      numbers[offset] = across[slot]
      numbers[offset + 1] = height[slot]
      numbers[offset + 2] = at[slot]
    }
    // Three empties the list of stretches once it has sent them. One still listed was never sent, so what it covers is
    // sent with what is new
    if (hits.updateRanges.length === 0) kept.unsent = first
    hits.clearUpdateRanges()
    const from = Math.max(kept.unsent, written - hitCapacity)
    const used = ringStretches(from, written, hitCapacity, hitNumbers, stretches)
    for (let i = 0; i < used; i++) hits.updateRanges.push(stretches[i])
    hits.needsUpdate = true
    kept.copied = written
  })

  return <group ref={group} />
}
