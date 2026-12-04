import { Canvas } from '@react-three/fiber'
import { Diagram } from './diagram/Diagram.tsx'
import { Hud } from './hud/Hud.tsx'
import { Panel } from './Panel.tsx'
import { createRenderer } from './renderer.ts'
import { camera } from './scene/camera.ts'
import { Scene } from './scene/Scene.tsx'
import { useExperiment } from './store.ts'

// The experiment in 3D, filling the window, with the diagram and the page's controls laid over it. The page's root
// names the view it shows, which is how the stylesheet places the diagram for each, and how a browser driving the page
// reads which is showing
function App() {
  const view = useExperiment((s) => s.view)

  return (
    <div className="page" data-view={view}>
      <Canvas gl={createRenderer} camera={camera} flat shadows="percentage">
        <Scene />
      </Canvas>
      <Diagram />
      <Hud />
      <Panel />
    </div>
  )
}

export default App
