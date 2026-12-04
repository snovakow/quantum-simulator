import { useEffect, useRef } from 'react'
import { burstSize, clearScreen, fireBurst, simulation } from '../simulation.ts'
import { useExperiment, views, type View } from '../store.ts'
import { countText } from './counts.ts'

// What is happening in each state of the detector, in one sentence, for someone who has never seen the experiment
const captions = {
  unobserved:
    'Unobserved, each photon passes through both slits as a wave, interferes with itself, ' +
    'and lands where the waves reinforce',
  measured:
    'Measured at the slits, each photon is found at one slit and carries on as a particle, ' +
    'so the screen shows the two slits',
} as const

// What each view is called on its button
const viewNames: Record<View, string> = {
  both: 'Both',
  scene: '3D',
  diagram: 'Diagram',
}

// The controls and readouts laid over the scene: the switch between the views at the top, and along the bottom the
// detector's switch, the buttons that run the bench, the counts of what has landed, and a caption saying what is
// happening. Each data-hud is a stable hook for driving the page in a browser
export function Hud() {
  const detector = useExperiment((s) => s.detector)
  const playing = useExperiment((s) => s.playing)
  const view = useExperiment((s) => s.view)
  const count = useRef<HTMLSpanElement>(null)

  // The counts change with every photon that lands, so they are written to the page from the simulation each frame,
  // never through React, and only when one of them has changed. The loop starts again when the detector is switched,
  // so its first frame writes the counts in the new state's form
  useEffect(() => {
    let frame = 0
    let landed = -1
    let left = -1
    let right = -1
    const write = () => {
      frame = requestAnimationFrame(write)
      const element = count.current
      const { found } = simulation
      if (!element || (simulation.landed === landed && found.left === left && found.right === right)) return
      landed = simulation.landed
      left = found.left
      right = found.right
      element.textContent = countText(landed, detector ? found : null)
    }
    frame = requestAnimationFrame(write)
    return () => cancelAnimationFrame(frame)
  }, [detector])

  return (
    <div className="hud">
      <div className="views" role="group" aria-label="View">
        {views.map((name) => (
          <button
            key={name}
            type="button"
            data-hud={`view-${name}`}
            aria-pressed={name === view}
            onClick={() => useExperiment.getState().setView(name)}
          >
            {viewNames[name]}
          </button>
        ))}
      </div>
      <div className="dock">
        <p className="caption" data-hud="caption" aria-live="polite">
          {detector ? captions.measured : captions.unobserved}
        </p>
        <div className="controls">
          <button
            type="button"
            className="detector"
            data-hud="detector"
            aria-pressed={detector}
            onClick={() => {
              const state = useExperiment.getState()
              state.setDetector(!state.detector)
            }}
          >
            <span className="switch" aria-hidden="true" />
            <span className="label">
              <span className="name">Detector at the slits</span>
              <span className="state">{detector ? 'On: measured' : 'Off: unobserved'}</span>
            </span>
          </button>
          <div className="actions">
            <button
              type="button"
              data-hud="play"
              onClick={() => {
                const state = useExperiment.getState()
                state.setPlaying(!state.playing)
              }}
            >
              {playing ? 'Pause' : 'Resume'}
            </button>
            <button type="button" data-hud="fire" onClick={fireBurst}>
              Fire {burstSize}
            </button>
            <button type="button" data-hud="clear" onClick={clearScreen}>
              Clear
            </button>
          </div>
          <span className="count" data-hud="count" ref={count} />
        </div>
      </div>
    </div>
  )
}
