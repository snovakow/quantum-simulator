import { AdditiveBlending } from 'three'
import {
  atan,
  attribute,
  cameraViewMatrix,
  float,
  max,
  mix,
  saturate,
  select,
  uv,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import { SpriteNodeMaterial } from 'three/webgpu'
import { collapseTime } from '../experiment/simulation.ts'
import { benchTime, lightColour } from './light.ts'
import { leastWidth } from './sprites.ts'

// The names of the attributes on the particles' quad that hold each particle's own numbers: where its head is in the
// scene and when its wave began to collapse, on the simulation's clock; and where the tail of its streak is
export const headAttribute = 'head'
export const tailAttribute = 'tail'

// How wide a particle's point is, its soft halo included, in the scene's units
const pointWidth = 0.13
// How much of the point's width its pale core takes
const coreShare = 0.4
// How bright the halo is at its middle, against the light's own colour, and the core on top of it
const haloLight = 1.6
const coreLight = 4
// How far the core's colour goes from the light's toward white
const corePaleness = 0.65
// How wide the streak is, against the point, and how bright at its head
const streakShare = 0.45
const streakLight = 1.4
// How bright a particle is as its wave begins to collapse onto it, against its full light, which it reaches as the
// collapse ends
const firstLight = 0.35
// The narrowest a point is drawn, in pixels, so that its streak is still a pixel or so wide
const leastPixels = 3
// Shorter than this, in the scene's units as the camera sees it, a streak has no direction to be turned to
const shortest = 1e-5

// The particles' material: each a small bright point with a core paler than the light, and behind it a short streak
// back along its line of flight, fading toward its tail. A sprite's material, for a quad drawn once for each particle,
// facing the camera and turned and stretched so that it reaches from the streak's tail to just past the point
export function particleMaterial() {
  const head = attribute<'vec4'>(headAttribute, 'vec4')
  const tail = attribute<'vec3'>(tailAttribute, 'vec3')
  const front = head.xyz
  const middle = front.add(tail).mul(0.5)
  const { drawn, narrowed } = leastWidth(middle, float(pointWidth), leastPixels)

  // The streak as the camera sees it, across the picture: its length, and the angle it is turned to
  const run = cameraViewMatrix.mul(vec4(front.sub(tail), 0)).xy
  const reach = run.length()
  const turn = select(reach.greaterThan(shortest), atan(run.y, run.x), float(0))

  // The particle grows in as its wave collapses onto it
  const appear = mix(firstLight, 1, saturate(benchTime.sub(head.w).div(collapseTime)))
  const strength = varying(appear.mul(narrowed).mul(narrowed))

  // A point in the quad, in the scene's units, measured from the quad's middle along the streak toward the head and
  // across it. The quad is the streak's length and half a point longer at each end, so the point's disc fits at the
  // head and the streak's rounded tail at the other
  const streakLength = varying(reach)
  const width = varying(drawn)
  const along = uv().x.sub(0.5).mul(streakLength.add(width))
  const across = uv().y.sub(0.5).mul(width)
  const toHead = along.sub(streakLength.mul(0.5))

  // The point: a soft halo, and a core inside it
  const fromHead = vec2(toHead, across).length().div(width.mul(0.5))
  const halo = saturate(fromHead.mul(fromHead).oneMinus()).pow(3)
  const fromCore = fromHead.div(coreShare)
  const core = saturate(fromCore.mul(fromCore).oneMinus()).pow(2)

  // The streak: from nothing at its tail to its full light at the head, soft across its width, and nothing ahead of
  // the head, where the point alone shines
  const fromTail = saturate(along.add(streakLength.mul(0.5)).div(max(streakLength, shortest)))
  const fromLine = across.div(width.mul(0.5 * streakShare))
  const profile = saturate(fromLine.mul(fromLine).oneMinus())
  const streak = select(toHead.lessThan(0), fromTail.mul(fromTail).mul(profile), float(0))

  const outer = lightColour.mul(halo.mul(haloLight).add(streak.mul(streakLight)))
  const inner = mix(lightColour, vec3(1), corePaleness).mul(core.mul(coreLight))

  const material = new SpriteNodeMaterial()
  material.positionNode = middle
  material.scaleNode = vec2(reach.add(drawn), drawn)
  material.rotationNode = turn
  // Its colour is black and its alpha 1, so that it adds its light alone, and the light is what it emits, so that
  // the bloom takes it up
  material.colorNode = vec4(0, 0, 0, 1)
  material.emissiveNode = outer.add(inner).mul(strength)
  material.blending = AdditiveBlending
  // Drawn after what it flies in front of, and leaving the depth alone so the particles don't hide each other
  material.transparent = true
  material.depthWrite = false
  material.fog = false
  return material
}
