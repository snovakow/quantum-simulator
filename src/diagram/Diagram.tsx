import { useEffect, useRef } from 'react'
import { useExperiment } from '../store.ts'
import { createDrawing, drawDiagram } from './drawing.ts'
import { fitDiagram } from './layout.ts'

// The experiment as a labelled top-down schematic, drawn from the same simulation as the scene. Its root is the panel
// the stylesheet places for each view, holding the one canvas the diagram is drawn on
export function Diagram() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const view = useExperiment((s) => s.view)
  const hidden = view === 'scene'

  // While the diagram shows, it is drawn each frame from the simulation, which the scene steps: the diagram only reads
  // it. Its canvas has as many pixels as its box on the page has at the screen's density, kept so as the box changes
  // size and as the window moves to a screen of another density. Giving the canvas its pixels clears it, and a new
  // size is only known after the frame's drawing, so the diagram is drawn again as soon as its canvas is sized, or that
  // frame would show it empty. Hidden, it draws nothing at all
  useEffect(() => {
    const element = canvas.current
    const context = element?.getContext('2d')
    if (hidden || !element || !context) return undefined
    const drawing = createDrawing()
    let width = 0
    let height = 0
    let pixelRatio = 0
    let layout = fitDiagram(width, height)
    let frame = 0
    // Gives the canvas as many pixels as its box has at the screen's density, and lays the diagram out in the box
    const size = () => {
      pixelRatio = window.devicePixelRatio || 1
      element.width = Math.max(Math.round(width * pixelRatio), 1)
      element.height = Math.max(Math.round(height * pixelRatio), 1)
      layout = fitDiagram(width, height)
    }
    const observer = new ResizeObserver((entries) => {
      const box = entries[entries.length - 1].contentRect
      width = box.width
      height = box.height
      size()
      drawDiagram(context, drawing, layout, pixelRatio)
    })
    observer.observe(element)
    const draw = () => {
      frame = requestAnimationFrame(draw)
      if (window.devicePixelRatio !== pixelRatio) size()
      drawDiagram(context, drawing, layout, pixelRatio)
    }
    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [hidden])

  return (
    <section className="diagram" data-diagram="panel" aria-label="Diagram of the experiment">
      <canvas className="diagram-canvas" ref={canvas} />
    </section>
  )
}
