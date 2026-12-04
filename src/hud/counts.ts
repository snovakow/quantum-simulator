import type { PerSlit } from '../experiment/simulation.ts'

// A count as the page shows it, with its thousands grouped, in the page's own English whatever the reader's locale
function grouped(count: number): string {
  return count.toLocaleString('en-GB')
}

// The counts' readout, on one line: how many photons have landed on the screen and, while the detector is on, how
// many it has found at each slit. Those are said to be found, since they are not a split of the landed: a photon is
// found before it lands. Without the detector nothing is found at either, so the slits aren't named
export function countText(landed: number, found: PerSlit | null): string {
  const shown = `${grouped(landed)} landed`
  if (!found) return shown
  return `${shown} · found: left ${grouped(found.left)} · right ${grouped(found.right)}`
}
