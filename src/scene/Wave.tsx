import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useRef } from 'react'
import { type Mesh } from 'three'
import { screenHalfHeight, screenHalfWidth, slitWidth, sourceDistance } from '../experiment/bench.ts'
import { simulation } from '../simulation.ts'
import { useExperiment } from '../store.ts'
import { place, plateHalfWidth, screenFace, slitHalfHeight } from './layout.ts'
import { waveBehind } from './packets.ts'
import { sheetMaterial, standingMaterial } from './waveMaterials.ts'

// How far in front of the screen's face its light stands, and where the sheet behind the barrier ends: clear of the
// face, so the face never covers it, and nearer the face than the dots, which stand in front of it
const hair = 0.002
// How far the sheet behind the barrier reaches along the bench, from the barrier to the screen's light
const backLength = screenFace - hair

// Each photon's probability wave, drawn as light over the bench. Two flat sheets lie in the beam's plane, meeting
// inside the barrier's plate: one from the source to the barrier, as wide as the barrier, and one from the barrier to
// the screen, as wide as the screen. Light also stands upright in each slit as the wave passes through both, and on
// the screen's face as the wave arrives, where the dots then land. Everything is drawn in the scene's own pass, so the
// apparatus hides the wave through the ordinary depth test
export function Wave() {
  const slitSeparation = useExperiment((s) => s.apparatus.slitSeparation)
  const front = useRef<Mesh>(null)
  const back = useRef<Mesh>(null)
  const leftSlit = useRef<Mesh>(null)
  const rightSlit = useRef<Mesh>(null)
  const screen = useRef<Mesh>(null)

  // A layout effect, so the wave has its materials before the first frame draws it
  useLayoutEffect(() => {
    const frontSheet = sheetMaterial(false, plateHalfWidth)
    const backSheet = sheetMaterial(true, screenHalfWidth)
    const inSlits = standingMaterial(false)
    const onScreen = standingMaterial(true)
    if (front.current) front.current.material = frontSheet
    if (back.current) back.current.material = backSheet
    if (leftSlit.current) leftSlit.current.material = inSlits
    if (rightSlit.current) rightSlit.current.material = inSlits
    if (screen.current) screen.current.material = onScreen
    return () => {
      frontSheet.dispose()
      backSheet.dispose()
      inSlits.dispose()
      onScreen.dispose()
    }
  }, [])

  // The sheet behind the barrier and the light on the screen are drawn only while some photon's wave is behind the
  // barrier, which with the detector on is never
  useFrame(() => {
    const { photons, time } = simulation
    let behind = false
    for (let i = 0; i < photons.length && !behind; i++) behind = waveBehind(photons[i], time)
    if (back.current) back.current.visible = behind
    if (screen.current) screen.current.visible = behind
  })

  return (
    <group>
      <mesh ref={front} position={place(-sourceDistance / 2, 0, 0)} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[2 * plateHalfWidth, sourceDistance]} />
      </mesh>
      <mesh ref={back} position={place(backLength / 2, 0, 0)} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[2 * screenHalfWidth, backLength]} />
      </mesh>
      <mesh ref={leftSlit} position={place(0, -slitSeparation / 2, 0)}>
        <planeGeometry args={[slitWidth, 2 * slitHalfHeight]} />
      </mesh>
      <mesh ref={rightSlit} position={place(0, slitSeparation / 2, 0)}>
        <planeGeometry args={[slitWidth, 2 * slitHalfHeight]} />
      </mesh>
      <mesh ref={screen} position={place(screenFace - hair, 0, 0)}>
        <planeGeometry args={[2 * screenHalfWidth, 2 * screenHalfHeight]} />
      </mesh>
    </group>
  )
}
