import { Canvas } from '@react-three/fiber'
import { Hud } from './hud/Hud.tsx'
import { Panel } from './Panel.tsx'
import { createRenderer } from './renderer.ts'
import { camera } from './scene/camera.ts'
import { Scene } from './scene/Scene.tsx'

// The experiment in 3D, filling the window, with the page's controls laid over it
function App() {
  return (
    <>
      <Canvas gl={createRenderer} camera={camera} flat shadows="percentage">
        <Scene />
      </Canvas>
      <Hud />
      <Panel />
    </>
  )
}

export default App
