import { Canvas } from '@react-three/fiber'
import { Scene } from './scene/Scene.tsx'

// Up and off to one side of the box, looking down at it
const camera = { fov: 50, position: [3, 2.5, 4] as const }

function App() {
  return (
    <Canvas camera={camera}>
      <Scene />
    </Canvas>
  )
}

export default App
