import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useRef } from 'react'
import { MaterialBlending } from 'three'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import { emissive, max, mrt, output, pass, vec4 } from 'three/tsl'
import { BlendMode, RenderPipeline, WebGPURenderer } from 'three/webgpu'
import { useExperiment } from '../store.ts'

// How strongly what emits glows. The bloom's five blurs weigh 3 in all, so a broad patch of light gains three quarters
// of its own brightness in glow, and a small one, a dot or a lamp, a soft halo. Any stronger and the wave's broad
// sheets would lay a haze of their colour over the whole room, and their crests would pass the light's own colour
const bloomStrength = 0.25
// How far the glow spreads, from 0, close around what shines, to 1, wide: close, so that the glow stays by the light
const bloomRadius = 0.1
// How bright what emits must be to glow, by its luminance: not at all, so that the light glows in every colour it can
// take. Violet at the short end of the panel's range emits with a luminance under 0.02, which a threshold that suited
// green light would leave without a glow
const bloomThreshold = 0
// How many samples a pixel of the scene takes with three's WebGL 2 fallback, where WebGPU takes the renderer's four.
// The fallback resolves each of the pass's two targets with a copy of its own, which at twice a screen's density made
// four samples two thirds of its frame, and a large window fell short of 60 frames a second; two smooth the
// apparatus's edges nearly as well
const fallbackSamples = 2
// A positive priority takes the frame from R3F, which then leaves the drawing to this, after every other callback
const renderPriority = 1

// Each material writes what it emits to a second target beside its colour, which only the bloom reads, so only what
// shines glows. The emissive target blends as each material's colour does, where three would otherwise have each draw
// there replace what is under it: the experiment's light adds up, sheet over sheet and dot over dot. One for the
// page's life: three keeps a set of drawing state for every object in the scene for each of these it draws with, by
// its id, and keeps that set until the objects go, so a new one at each rebuild would leave a set behind every time
const withEmissive = mrt({ output, emissive: vec4(emissive, output.a) })
withEmissive.setBlendMode('emissive', new BlendMode(MaterialBlending))

// Bloom over the frame, and the frame's drawing: the scene once, with what each material emits beside it, and the glow
// of that light over it, kept in its colour where it passes what a display shows. The glow is made from the emissive
// target rather than from the scene's colour above a threshold, which would make green light glow and never violet or
// deep blue, whose luminance is low, and would make the hardware's highlights glow. So the experiment's light is drawn
// by materials with a black colour and the light in their emissive node, and a material's emissive is exactly what
// glows
export function Glow() {
  const get = useThree((s) => s.get)
  const pipeline = useRef<RenderPipeline | null>(null)

  // A layout effect, so the pipeline is made before the first frame it draws
  useLayoutEffect(() => {
    const { gl, scene, camera } = get()
    if (!(gl instanceof WebGPURenderer)) return undefined
    // WebGPU is given the renderer's own count of samples, as it would turn any fewer than four into one. Nothing after
    // the pass reads its samples or its depth, so it is asked to keep neither once its colours are resolved, and not to
    // resolve its depth
    const scenePass = pass(scene, camera, {
      samples: 'isWebGPUBackend' in gl.backend ? gl.samples : fallbackSamples,
      storeMultisampledColorBuffer: false,
      storeMultisampledDepthBuffer: false,
      resolveDepthBuffer: false,
    })
    // What each material emits is kept in the pass's own half floats, since light added up there can pass 1, which a
    // byte a channel would clip
    scenePass.setMRT(withEmissive)
    const sceneColor = scenePass.getTextureNode()
    const glow = bloom(scenePass.getTextureNode('emissive'), bloomStrength, bloomRadius, bloomThreshold)
    const lit = sceneColor.rgb.add(glow.rgb)
    // Light that adds up past what a display can show, where many dots pile up or light overlaps light, is brought back
    // to it whole, so that it keeps its colour: clipped a channel at a time, green would turn yellow and every colour
    // would turn toward white. Light within the display's range is left as it is
    const brightest = max(lit.r, max(lit.g, lit.b))
    // The scene's own alpha, which the glow would otherwise add to. So the glow is seen only where the scene is opaque
    const made = new RenderPipeline(gl, vec4(lit.div(max(brightest, 1)), sceneColor.a))
    pipeline.current = made
    return () => {
      pipeline.current = null
      made.dispose()
      glow.dispose()
      scenePass.dispose()
    }
  }, [get])

  // The frame is drawn each time, except while the diagram fills the window and hides the scene: the bench still
  // steps and the parts still follow it, so the scene is whole and up to date the first frame it is shown again.
  // Nothing is made or let go at a switch. The view is read from the store as each frame is drawn rather than through
  // a selector, which would render this again at every switch for nothing
  useFrame(() => {
    if (useExperiment.getState().view !== 'diagram') pipeline.current?.render()
  }, renderPriority)

  return null
}
