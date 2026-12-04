import type { PerSlit } from '../experiment/simulation.ts'

// A count as the page shows it, with its thousands grouped, in the page's own English whatever the reader's locale
function grouped(count: number): string {
  return count.toLocaleString('en-GB')
}

// The counts' readout, on one line: how many photons have landed on the screen and, while the detector is on, how
// many it has found at each slit. Without the detector nothing is found at either, so the slits aren't named
export function countText(landed: number, found: PerSlit | null): string {
  const shown = `${grouped(landed)} landed`
  if (!found) return shown
  return `${shown} · left slit ${grouped(found.left)} · right slit ${grouped(found.right)}`
}
