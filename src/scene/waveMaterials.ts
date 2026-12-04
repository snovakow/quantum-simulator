import { AdditiveBlending, DoubleSide } from 'three'
import { float, fwidth, max, positionWorld, vec4 } from 'three/tsl'
import { MeshBasicNodeMaterial, type Node } from 'three/webgpu'
import { beamHeight } from './layout.ts'
import { benchUniforms, lightColour } from './light.ts'
import { lightAt, sheetLight, standingLight } from './waveNodes.ts'

// The materials the wave's light is drawn with. Each works the wave out afresh at every pixel's own point on the
// bench, read from where the pixel is in the scene: across the bench is the scene's x, along it the scene's negative
// z, and height is measured up from the beam's axis

// What draws a shine of the experiment's light: black, so that the light it emits is all it adds, and wholly opaque,
// since an additive blend adds a colour as it is only at full alpha. It is drawn after what is solid, which hides it
// through the ordinary depth test, and hides nothing itself, so that the light adds up wherever it overlaps. It is
// seen from both sides, and the light it emits is what the bloom makes glow
function lightMaterial(shine: Node<'float'>): MeshBasicNodeMaterial {
  const material = new MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
  })
  material.colorNode = vec4(0, 0, 0, 1)
  material.emissiveNode = lightColour.mul(shine)
  material.fog = false
  return material
}

// Makes the material of a sheet lying in the beam's plane, reaching this far either side of the axis: the one in
// front of the barrier carries the source's wave, and the one behind it the two slits'. It is lit by how likely the
// photon is to be found at each point, with a brighter line along each crest
export function sheetMaterial(behind: boolean, halfWidth: number): MeshBasicNodeMaterial {
  const across = positionWorld.x
  const wave = lightAt({ across, along: positionWorld.z.negate(), height: float(0) }, behind)
  // How many wavelengths of path the pixel spans, the most of any of the ripples' paths. It is a screen derivative,
  // which is worked out at the shader's top level, outside anything the shader might skip
  const widest = wave.paths.map((path) => fwidth(path)).reduce((most, each) => max(most, each))
  const span = widest.div(benchUniforms.wavelength)
  return lightMaterial(sheetLight(wave.light, wave.cosine, span, across, halfWidth))
}

// Makes the material of the light standing upright where the wave crosses the apparatus: in the slits, as each packet
// passes through both, lit by the source's wave there; or on the screen's face, lit by the two slits' waves as each
// packet arrives
export function standingMaterial(behind: boolean): MeshBasicNodeMaterial {
  const point = { across: positionWorld.x, along: positionWorld.z.negate(), height: positionWorld.y.sub(beamHeight) }
  return lightMaterial(standingLight(lightAt(point, behind).light, point.height))
}
