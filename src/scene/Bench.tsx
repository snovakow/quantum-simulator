import { useLayoutEffect, useRef } from 'react'
import type { Mesh } from 'three'
import { createBreadboard } from './breadboard.ts'
import { benchFarEdge, benchHalfWidth, benchNearEdge, benchThickness } from './layout.ts'

// The table's size and where its middle stands: its top at the scene's height 0, from its near edge to its far one
const tableSize = [2 * benchHalfWidth, benchThickness, benchFarEdge - benchNearEdge] as const
const tablePosition = [0, -benchThickness / 2, -(benchNearEdge + benchFarEdge) / 2] as const

// The optical table the apparatus stands on: a dark breadboard, its top a grid of tapped holes
export function Bench() {
  const mesh = useRef<Mesh>(null)

  // A layout effect, so the table has its material before the first frame draws it
  useLayoutEffect(() => {
    const material = createBreadboard()
    if (mesh.current) mesh.current.material = material
    return () => material.dispose()
  }, [])

  return (
    <mesh ref={mesh} position={tablePosition} receiveShadow>
      <boxGeometry args={tableSize} />
    </mesh>
  )
}
