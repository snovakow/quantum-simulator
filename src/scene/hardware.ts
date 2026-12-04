import { MeshStandardMaterial } from 'three'

// The plain materials the apparatus is made of, one of each for the page's life and shared by every part, so never
// disposed. None of them emits: only the experiment's light glows

// Matt black anodised aluminium, which the mounts, posts, frames, housings and the barrier's plate are made of: dark
// enough that the experiment's light outshines it, with a soft sheen that lets its edges catch the key light
export const anodised = new MeshStandardMaterial({ color: '#202126', roughness: 0.5, metalness: 0.35 })

// The screen's face: a matt coating a little lighter than the hardware about it, so the panel reads in its frame and
// the dots that land on it stand out against it
export const screenCoating = new MeshStandardMaterial({ color: '#25262a', roughness: 0.9, metalness: 0 })
