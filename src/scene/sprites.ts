import { cameraProjectionMatrix, cameraViewMatrix, float, max, screenSize, vec4 } from 'three/tsl'
import type { Node } from 'three/webgpu'

// What the scene's sprites share: how to keep a small one from shrinking below a pixel, where it would flicker as it
// moves and drop out between pixels

// A sprite's width as it is drawn, and how much its light is scaled by for it
interface DrawnWidth {
  // The sprite's own width, or the narrowest it may be drawn at, in the scene's units, whichever is wider
  drawn: Node<'float'>
  // Its own width over the width drawn: 1 unless it is drawn wider than it is, when its light is scaled by the
  // square of this, so that it gives the same light in all as it would at its own width
  narrowed: Node<'float'>
}

// The width a sprite at a place is drawn at, no narrower than so many pixels of the picture. The pixels' width there
// is found from how far in front of the camera the place is, the lens, and the picture's height in pixels
export function leastWidth(place: Node<'vec3'>, width: Node<'float'>, leastPixels: number): DrawnWidth {
  const away = max(cameraViewMatrix.mul(vec4(place, 1)).z.negate(), 0.01)
  const pixelsPerUnit = screenSize.y.mul(0.5).mul(cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y).div(away)
  const drawn = max(width, float(leastPixels).div(pixelsPerUnit))
  return { drawn, narrowed: width.div(drawn) }
}
