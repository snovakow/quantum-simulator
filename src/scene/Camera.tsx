import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { PerspectiveCamera, Vector2 } from 'three'
import { useExperiment } from '../store.ts'
import {
  lowestElevation,
  nearestDistance,
  offsetFor,
  openingView,
  orbitTarget,
  placeAtOpening,
  scaleDistance,
} from './camera.ts'

// The furthest the controls let the camera's line to the target lean from straight down
const lowestPolarAngle = Math.PI / 2 - lowestElevation
// The least change in the picture's offset, in CSS pixels, worth working the camera's projection out again for
const offsetStep = 0.25
// The offset the picture is moved by this frame, written over in place
const offset = new Vector2()

// The camera's controls. A drag turns the view about the middle of the bench, and the wheel or a pinch moves it in
// and out. The camera is kept above the bench, never looking from lower than a shallow angle over it, never nearer
// the target than the apparatus's tops allow nor farther than a little past the opening view, and it cannot pan, so
// it always turns about the bench. The page opens on a view that frames the whole bench in the room the page's
// controls and the diagram leave, standing farther back in a narrow window, and a later change of the window's size
// keeps the visitor's own zoom in proportion to it. The picture is moved by a view offset, which keeps the bench in
// the middle of its room as the camera turns while the camera still turns about the bench's middle
export function Camera() {
  const get = useThree((s) => s.get)
  const width = useThree((s) => s.size.width)
  const height = useThree((s) => s.size.height)
  const view = useExperiment((s) => s.view)
  const opening = useMemo(() => openingView(width, height, view), [width, height, view])
  // The window, view and opening distance the camera was last framed for, its distance 0 before it has been, and the
  // offset its projection was last worked out with
  const framed = useRef({ width: 0, height: 0, view, distance: 0, offsetX: 0, offsetY: 0 })

  // A layout effect, so the first frame is drawn from the opening view. A change of the window's size moves the
  // camera by as much as the opening view moved, so a visitor's zoom is kept, not undone. A change of view does the
  // same, for the same reason: beside the diagram the bench has less room, so the camera stands back in proportion,
  // and it comes forward again when the diagram is put away, wherever the visitor had turned or zoomed it to. Going
  // back to the view it came from brings it back to where it was, unless the controls' nearest distance stopped it
  // short as it came forward
  useLayoutEffect(() => {
    const { camera } = get()
    const last = framed.current
    if (last.distance === 0) placeAtOpening(camera.position, opening.distance)
    else scaleDistance(camera.position, opening.distance / last.distance)
    offsetFor(camera.position, opening.distance, width, height, view, offset)
    last.width = width
    last.height = height
    last.view = view
    last.distance = opening.distance
    last.offsetX = offset.x
    last.offsetY = offset.y
    if (camera instanceof PerspectiveCamera) {
      camera.setViewOffset(width, height, offset.x, offset.y, width, height)
      camera.updateProjectionMatrix()
    }
    return () => {
      if (camera instanceof PerspectiveCamera) camera.clearViewOffset()
    }
  }, [get, width, height, view, opening])

  // The picture's offset follows the camera as it turns. It runs after the controls have moved the camera this frame
  useFrame(({ camera }) => {
    const last = framed.current
    if (last.distance === 0 || !(camera instanceof PerspectiveCamera)) return
    offsetFor(camera.position, last.distance, last.width, last.height, last.view, offset)
    if (Math.abs(offset.x - last.offsetX) < offsetStep && Math.abs(offset.y - last.offsetY) < offsetStep) return
    last.offsetX = offset.x
    last.offsetY = offset.y
    camera.setViewOffset(last.width, last.height, offset.x, offset.y, last.width, last.height)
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
