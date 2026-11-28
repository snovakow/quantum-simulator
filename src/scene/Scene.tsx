import { Grid, OrbitControls } from '@react-three/drei'
import { SpinningBox } from './SpinningBox.tsx'

// A starter scene: a box spinning over a grid that fades into the distance, orbited by dragging
export function Scene() {
  return (
    <>
      <color attach="background" args={['#15151a']} />
      <ambientLight intensity={0.5} />
      <directionalLight position={[5, 8, 5]} intensity={2} />
      <SpinningBox position={[0, 1, 0]} />
      <Grid infiniteGrid cellColor="#3a3a44" sectionColor="#6a6a7a" fadeDistance={25} />
      <OrbitControls makeDefault target={[0, 1, 0]} />
    </>
  )
}
