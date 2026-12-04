import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { PerspectiveCamera } from 'three'
import {
  liftFor,
  lowestElevation,
  nearestDistance,
  openingView,
  orbitTarget,
  placeAtOpening,
  scaleDistance,
} from './camera.ts'

// The furthest the controls let the camera's line to the target lean from straight down
const lowestPolarAngle = Math.PI / 2 - lowestElevation
// The least change in the picture's lift, in CSS pixels, worth working the camera's projection out again for
const liftStep = 0.25

// The camera's controls. A drag turns the view about the middle of the bench, and the wheel or a pinch moves it in
// and out. The camera is kept above the bench, never looking from lower than a shallow angle over it, never nearer
// the target than the apparatus's tops allow nor farther than a little past the opening view, and it cannot pan, so
// it always turns about the bench. The page opens on a view that frames the whole bench between the page's controls,
// standing farther back in a narrow window, and a later change of the window's size keeps the visitor's own zoom in
// proportion to it. The picture is raised by a view offset, which keeps the bench midway between the controls as the
// camera turns while the camera still turns about the bench's middle
export function Camera() {
  const get = useThree((s) => s.get)
  const width = useThree((s) => s.size.width)
  const height = useThree((s) => s.size.height)
  const opening = useMemo(() => openingView(width, height), [width, height])
  // The window and opening distance the camera was last framed for, its distance 0 before it has been, and the lift
  // its projection was last worked out with
  const framed = useRef({ width: 0, height: 0, distance: 0, lift: 0 })

  // A layout effect, so the first frame is drawn from the opening view. A change of the window's size moves the
  // camera by as much as the opening view moved, so a visitor's zoom is kept, not undone
  useLayoutEffect(() => {
    const { camera } = get()
    const last = framed.current
    if (last.distance === 0) placeAtOpening(camera.position, opening.distance)
    else scaleDistance(camera.position, opening.distance / last.distance)
    last.width = width
    last.height = height
    last.distance = opening.distance
    last.lift = liftFor(camera.position, opening.distance, width, height)
    if (camera instanceof PerspectiveCamera) {
      camera.setViewOffset(width, height, 0, last.lift, width, height)
      camera.updateProjectionMatrix()
    }
    return () => {
      if (camera instanceof PerspectiveCamera) camera.clearViewOffset()
    }
  }, [get, width, height, opening])

  // The picture's lift follows the camera as it turns. It runs after the controls have moved the camera this frame
  useFrame(({ camera }) => {
    const last = framed.current
    if (last.distance === 0 || !(camera instanceof PerspectiveCamera)) return
    const lift = liftFor(camera.position, last.distance, last.width, last.height)
    if (Math.abs(lift - last.lift) < liftStep) return
    last.lift = lift
    camera.setViewOffset(last.width, last.height, 0, lift, last.width, last.height)
    camera.updateProjectionMatrix()
  })

  return (
    <OrbitControls
      makeDefault
      target={orbitTarget}
      enablePan={false}
      minDistance={nearestDistance}
      maxDistance={opening.farthest}
      maxPolarAngle={lowestPolarAngle}
    />
  )
}
