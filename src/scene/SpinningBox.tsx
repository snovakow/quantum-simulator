import { useCursor } from '@react-three/drei'
import { useFrame, type ThreeElements } from '@react-three/fiber'
import { useRef, useState } from 'react'
import type { Mesh } from 'three'

// A box that turns every frame, turns pink under the pointer and grows when clicked
export function SpinningBox(props: ThreeElements['mesh']) {
  const meshRef = useRef<Mesh>(null!)
  const [hovered, setHovered] = useState(false)
  const [active, setActive] = useState(false)
  useCursor(hovered)

  // Runs every frame outside React's render cycle, so it turns the box through the ref rather than through state
  useFrame((_state, delta) => {
    meshRef.current.rotation.x += delta * 0.5
    meshRef.current.rotation.y += delta
  })

  return (
    <mesh
      {...props}
      ref={meshRef}
      scale={active ? 1.5 : 1}
      onClick={() => setActive((value) => !value)}
      onPointerOver={(event) => {
        event.stopPropagation()
        setHovered(true)
      }}
      onPointerOut={() => setHovered(false)}
    >
      <boxGeometry />
      <meshStandardMaterial color={hovered ? 'hotpink' : 'orange'} />
    </mesh>
  )
}
