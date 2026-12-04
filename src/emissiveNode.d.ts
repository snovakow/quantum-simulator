import type { Node } from 'three/webgpu'

// Every node material adds its emissiveNode to the light it gives, and writes it where the bloom reads what shines
// (three r187's NodeMaterial.setupLighting), but @types/three 0.187 declares it on the lit materials alone. The
// experiment's light is drawn by sprites and by unlit meshes, which set it too. Each material's class is a default
// export, so its node properties, which it takes, gain it instead
declare module 'three/src/materials/nodes/SpriteNodeMaterial.js' {
  interface SpriteNodeMaterialNodeProperties {
    // What the sprite gives off, added to its colour and lighting the bloom
    emissiveNode?: Node | null
  }
}

declare module 'three/src/materials/nodes/MeshBasicNodeMaterial.js' {
  interface MeshBasicNodeMaterialNodeProperties {
    // What the mesh gives off, added to its colour and lighting the bloom
    emissiveNode?: Node | null
  }
}
