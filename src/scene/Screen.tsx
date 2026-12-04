import { screenHalfHeight, screenHalfWidth } from '../experiment/bench.ts'
import { anodised, screenCoating } from './hardware.ts'
import { apparatusTop, beamHeight, place, screenFace } from './layout.ts'

// How thick the screen's panel is, behind its face
const panelThickness = 0.06
// The frame round the face: how wide its bars are, how far they stand proud of the face toward the slits, and how
// deep they are along the bench, reaching behind the panel
const barWidth = 0.08
const barProud = 0.02
const barDepth = 0.14
const barFront = screenFace - barProud
const barBack = barFront + barDepth
// How far the frame reaches across the bench either side of the axis, and up from the axis
const frameEdge = screenHalfWidth + barWidth
const frameTop = screenHalfHeight + barWidth
// The posts either side of the frame, from the table to the apparatus's top, and the base plates they stand on
const postRadius = 0.05
const postAcross = frameEdge + postRadius
const baseWidth = 0.3
const baseHeight = 0.04
const baseLength = 0.4
// How many sides the posts are drawn with
const postSides = 24
// The two sides of the axis, as the bench's across counts them
const sides = [-1, 1] as const

interface BarProps {
  // Where the bar starts and ends across the bench
  across: readonly [number, number]
  // Where it starts and ends in height, from the axis
  height: readonly [number, number]
}

// One bar of the screen's frame: a box spanning its bounds across the bench and in height
function Bar({ across: [left, right], height: [low, high] }: BarProps) {
  return (
    <mesh
      position={place((barFront + barBack) / 2, (left + right) / 2, (low + high) / 2)}
      material={anodised}
      castShadow
      receiveShadow
    >
      <boxGeometry args={[right - left, high - low, barBack - barFront]} />
    </mesh>
  )
}

// The screen at the far end of the bench, where the photons land: a dark panel in a frame on posts, facing the slits.
// Its face, toward the slits, is exactly where the photons land, and the panel's thickness is behind it
export function Screen() {
  return (
    <group>
      <mesh position={place(screenFace + panelThickness / 2, 0, 0)} material={screenCoating} receiveShadow>
        <boxGeometry args={[2 * screenHalfWidth, 2 * screenHalfHeight, panelThickness]} />
      </mesh>
      <Bar across={[-frameEdge, frameEdge]} height={[screenHalfHeight, frameTop]} />
      <Bar across={[-frameEdge, frameEdge]} height={[-beamHeight, -screenHalfHeight]} />
      <Bar across={[-frameEdge, -screenHalfWidth]} height={[-screenHalfHeight, screenHalfHeight]} />
      <Bar across={[screenHalfWidth, frameEdge]} height={[-screenHalfHeight, screenHalfHeight]} />
      {sides.map((side) => (
        <group key={side}>
          <mesh
            position={place(screenFace + panelThickness / 2, side * postAcross, (apparatusTop - beamHeight) / 2)}
            material={anodised}
            castShadow
            receiveShadow
          >
            <cylinderGeometry args={[postRadius, postRadius, apparatusTop + beamHeight, postSides]} />
          </mesh>
          <mesh
            position={place(screenFace + panelThickness / 2, side * postAcross, baseHeight / 2 - beamHeight)}
            material={anodised}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[baseWidth, baseHeight, baseLength]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
