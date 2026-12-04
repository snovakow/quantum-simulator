import { AdditiveBlending } from 'three'
import {
  attribute,
  cameraPosition,
  exp,
  float,
  max,
  mix,
  saturate,
  select,
  sqrt,
  uv,
  varying,
  vec3,
  vec4,
} from 'three/tsl'
import { SpriteNodeMaterial } from 'three/webgpu'
import { collapseTime } from '../experiment/simulation.ts'
import { beamHeight, screenFace } from './layout.ts'
import { benchTime, lightColour } from './light.ts'
import { leastWidth } from './sprites.ts'

// The name of the attribute on the dots' quad that holds each dot's own numbers: how far across the screen its photon
// landed, how far above the axis, and when, on the simulation's clock
export const hitAttribute = 'hit'

// How far in front of the screen's face a dot stands, so that the face never covers it where the two meet
const hair = 0.003
// A settled dot's width, in the scene's units: a few pixels from the camera's first view, so that a burst shows as
// grains and a full screen as smooth light
const dotWidth = 0.045
// How bright a settled dot is at its middle, against the light's own colour. Overlapping dots add up, so a fringe
// brightens as it fills, and this is low enough that a well-filled fringe keeps its shading and its edges, and that
// each of the two bands takes thousands of dots to fill
const steadyLight = 0.5
// How much brighter on top of that a dot flashes as its wave's collapse ends, and how much wider it is then
const flashLight = 5
const flashSwell = 1.2
// How long the flash takes to die away to a third of itself, in seconds
const flashFade = 0.25
// How far the flash's colour goes from the light's toward white
const flashWhiteness = 0.6
// The narrowest a dot is drawn, in pixels. A dot that would be narrower is drawn this wide and as much dimmer
const leastPixels = 2
// The flattest sight line onto the screen that a dot is raised for, as the sine of its angle to the screen's face:
// past it the screen is seen nearly edge on, and the dots are lost in its slant anyway
const flattest = 0.25

// The dots' material: a soft round dot where each photon landed, which grows in as its wave collapses onto that point,
// flashes as the collapse ends and settles to a steady glow in the light's colour. Its light adds to what is under it,
// so a fringe brightens as its dots pile up. A sprite's material, for a quad drawn once for each dot and turned to
// face the camera
export function dotMaterial() {
  const hit = attribute<'vec3'>(hitAttribute, 'vec3')

  // The dot's life, on the bench's clock: it rises from nothing to its full light over the collapse, its flash peaking
  // as the collapse ends and dying away after. A burst's dots all land at one time, so they rise together
  const age = max(benchTime.sub(hit.z), 0)
  const rise = saturate(age.div(collapseTime))
  const flash = rise.mul(rise).mul(exp(max(age.sub(collapseTime), 0).div(flashFade).negate()))
  const light = rise.mul(steadyLight).add(flash.mul(flashLight))
  const width = rise.mul(flash.mul(flashSwell).add(1)).mul(dotWidth)

  // Where the dot is on the screen's face, and how wide it is drawn there
  const onFace = vec3(hit.x, hit.y.add(beamHeight), float(hair - screenFace))
  const { drawn, narrowed } = leastWidth(onFace, width, leastPixels)

  // A sprite is flat to the camera, and a slanting view puts half of it behind the screen's face. So the dot is moved
  // toward the camera along its sight line, which doesn't move it in the picture, until all of it is in front of the
  // face: by half its width times the tangent of the sight line's slant from the face's normal
  const sight = cameraPosition.sub(onFace).normalize()
  const facing = sight.z
  const slant = sqrt(max(facing.mul(facing).oneMinus(), 0)).div(max(facing, flattest))
  const raise = select(facing.greaterThan(0), drawn.mul(0.5).mul(slant), float(0))

  const colour = mix(lightColour, vec3(1), flash.mul(flashWhiteness))
  const glow = colour.mul(light).mul(narrowed).mul(narrowed)

  const material = new SpriteNodeMaterial()
  material.positionNode = onFace.add(sight.mul(raise))
  material.scaleNode = drawn
  // A soft disc, brightest at its middle and gone at its rim. The dot's glow is worked out once for it, in the vertex
  // stage. Its colour is black and its alpha 1, so that it adds its light alone, and the light is what it emits, so
  // that the bloom takes it up
  const fromMiddle = uv().sub(0.5).length()
  const disc = saturate(fromMiddle.mul(fromMiddle).mul(-4).add(1))
  material.colorNode = vec4(0, 0, 0, 1)
  material.emissiveNode = varying(glow).mul(disc.mul(disc))
  material.blending = AdditiveBlending
  // Drawn after the screen, which it stands in front of, and leaving the depth alone so the dots don't hide each other
  material.transparent = true
  material.depthWrite = false
  material.fog = false
  return material
}
