import { useThree } from '@react-three/fiber'
import { useLayoutEffect } from 'react'
import { MathUtils, SpotLight } from 'three'
import { beamHeight, benchMiddle, place } from './layout.ts'

// The room's dark, nearly black and opaque, since the glow shows only where the scene is
const roomColour = '#060608'
// The low fill from all round: a cool dim sky above and near black below, just enough to lift the hardware's sides
// out of the dark
const fillSky = '#4a5468'
const fillGround = '#08080a'
const fillIntensity = 0.5
// The key light: one soft warm spot above the bench and a little to the camera's side, wide enough to light the whole
// table with a pool that falls off past its ends, and the room's only light that casts shadows. It does not fade with
// distance, so its intensity is the light it lays on the bench
const key = {
  colour: '#fff4e6',
  intensity: 4,
  position: [3, 11, 2],
  angle: MathUtils.degToRad(42),
  penumbra: 0.8,
} as const
// Where the key light points: the middle of the bench, on the table's top
const keyTarget = place(benchMiddle, 0, -beamHeight)
// The key's shadows: a fine map, softened at their edges, and set just off the surfaces that cast them so that no
// surface shadows itself in stripes
const shadowMapSize = 2048
const shadowRadius = 4
const shadowBias = -0.0004
const shadowNormalBias = 0.02
// The part of the room the key's shadow map covers, from the light down past the table
const shadowNear = 6
const shadowFar = 20

// The dark room the experiment stands in, and the soft light from above that shows the apparatus
export function Room() {
  const get = useThree((s) => s.get)

  // A layout effect, so the key light is in place before the first frame draws the bench. It is made here rather
  // than in JSX, since its target must be in the scene for the light to aim at it
  useLayoutEffect(() => {
    const { scene } = get()
    const light = new SpotLight(key.colour, key.intensity, 0, key.angle, key.penumbra, 0)
    light.position.set(...key.position)
    light.target.position.set(...keyTarget)
    light.castShadow = true
    light.shadow.mapSize.set(shadowMapSize, shadowMapSize)
    light.shadow.radius = shadowRadius
    light.shadow.bias = shadowBias
    light.shadow.normalBias = shadowNormalBias
    light.shadow.camera.near = shadowNear
    light.shadow.camera.far = shadowFar
    scene.add(light, light.target)
    return () => {
      scene.remove(light, light.target)
      light.dispose()
    }
  }, [get])

  return (
    <>
      <color attach="background" args={[roomColour]} />
      <hemisphereLight args={[fillSky, fillGround, fillIntensity]} />
    </>
  )
}
