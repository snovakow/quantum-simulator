import { slitWidth } from '../experiment/bench.ts'
import { useExperiment } from '../store.ts'
import { anodised } from './hardware.ts'
import { beamHeight, place, plateHalfWidth, plateThickness, plateTop, slitHalfHeight } from './layout.ts'

// The frame round the plate: how wide its bars are, how deep along the bench, standing proud of the plate on both
// sides, and how far its underside is lifted off the table by the posts
const barWidth = 0.07
const barDepth = 0.14
const frameLift = 0.15
// Heights from the axis: the frame's underside, the bottom bar's top and the top bar's underside, between which the
// plate is cut
const frameBottom = frameLift - beamHeight
const plateBottom = frameBottom + barWidth
const plateUnderBar = plateTop - barWidth
// How far the frame reaches across the bench, either side of the axis
const frameEdge = plateHalfWidth + barWidth
// The posts either side of the frame, from the table to the frame's top, and the base plates they stand on
const postRadius = 0.05
const postAcross = frameEdge + postRadius
const baseWidth = 0.3
const baseHeight = 0.04
const baseLength = 0.4
// How many sides the posts are drawn with
const postSides = 24
// The two sides of the axis, as the bench's across counts them
const sides = [-1, 1] as const

interface PieceProps {
  // Where the piece starts and ends across the bench
  across: readonly [number, number]
  // Where it starts and ends in height, from the axis
  height: readonly [number, number]
  // How deep it is along the bench, centred on the slits' plane
  depth: number
}

// One straight piece of the barrier: a box spanning its bounds across the bench and in height, drawn as a unit box
// stretched, so that moving the slits only rescales pieces
function Piece({ across: [left, right], height: [low, high], depth }: PieceProps) {
  return (
    <mesh
      position={place(0, (left + right) / 2, (low + high) / 2)}
      scale={[right - left, high - low, depth]}
      material={anodised}
      castShadow
      receiveShadow
    >
      <boxGeometry />
    </mesh>
  )
}

// The barrier: a thin dark plate in a frame on posts across the bench, with two slits cut through it. The plate is
// built from pieces round two true gaps, so the slits are open wherever they are set, and it follows the store's
// slit separation
export function Barrier() {
  const slitSeparation = useExperiment((s) => s.apparatus.slitSeparation)
  const slitInner = slitSeparation / 2 - slitWidth / 2
  const slitOuter = slitSeparation / 2 + slitWidth / 2
  const fullHeight = [plateBottom, plateUnderBar] as const
  const aboveSlit = [slitHalfHeight, plateUnderBar] as const
  const belowSlit = [plateBottom, -slitHalfHeight] as const

  return (
    <group>
      <Piece across={[-plateHalfWidth, -slitOuter]} height={fullHeight} depth={plateThickness} />
      <Piece across={[-slitOuter, -slitInner]} height={aboveSlit} depth={plateThickness} />
      <Piece across={[-slitOuter, -slitInner]} height={belowSlit} depth={plateThickness} />
      <Piece across={[-slitInner, slitInner]} height={fullHeight} depth={plateThickness} />
      <Piece across={[slitInner, slitOuter]} height={aboveSlit} depth={plateThickness} />
      <Piece across={[slitInner, slitOuter]} height={belowSlit} depth={plateThickness} />
      <Piece across={[slitOuter, plateHalfWidth]} height={fullHeight} depth={plateThickness} />
      <Piece across={[-frameEdge, frameEdge]} height={[plateUnderBar, plateTop]} depth={barDepth} />
      <Piece across={[-frameEdge, frameEdge]} height={[frameBottom, plateBottom]} depth={barDepth} />
      <Piece across={[-frameEdge, -plateHalfWidth]} height={[plateBottom, plateUnderBar]} depth={barDepth} />
      <Piece across={[plateHalfWidth, frameEdge]} height={[plateBottom, plateUnderBar]} depth={barDepth} />
      {sides.map((side) => (
        <group key={side}>
          <mesh
            position={place(0, side * postAcross, (plateTop - beamHeight) / 2)}
            material={anodised}
            castShadow
            receiveShadow
          >
            <cylinderGeometry args={[postRadius, postRadius, plateTop + beamHeight, postSides]} />
          </mesh>
          <mesh
            position={place(0, side * postAcross, baseHeight / 2 - beamHeight)}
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
