import { collapsed, collapseNarrowing, collapseWeight } from '../collapse.ts'
import { waveSpeed } from '../experiment/bench.ts'
import { packetAge, particleHeight, passes, type Photon } from '../experiment/simulation.ts'

// Each photon in flight as the numbers its wave is drawn from, a row of them for each photon. When a photon is found,
// its wave stops travelling and shrinks to the point it is found at, seen through a window about that point that
// narrows to a bead as the wave grows stronger: the collapse module has the window's arithmetic, which the diagram
// draws its collapse with too

// The numbers one photon's wave is drawn from in a frame
export interface PacketRow {
  // How far the middle of the photon's packet has travelled from the source. A collapsing wave's has stopped
  travelled: number
  // 1 if the wave carries on behind the barrier, and 0 for a measured photon's, which ends at the slits
  behind: number
  // How much its light counts: 1 until it collapses, then the square of the collapse's strengthening, and nothing
  // for a row no photon fills or a wave that has finished collapsing
  weight: number
  // How narrow the window over its light is: 0 until it collapses, then one over the square of the window's radius
  narrowing: number
  // The point the wave collapses to, across the bench, along it and in height: 0 until the photon's fate is settled
  centreAcross: number
  centreAlong: number
  centreHeight: number
}

// A place the photon's fate has not settled yet is Infinity, which must never reach a shader, so it is 0 instead
function settled(value: number): number {
  return Number.isFinite(value) ? value : 0
}

// Fills a row with the numbers that draw nothing: the row of a place in the table no photon fills
export function clearRow(row: PacketRow): void {
  row.travelled = 0
  row.behind = 0
  row.weight = 0
  row.narrowing = 0
  row.centreAcross = 0
  row.centreAlong = 0
  row.centreHeight = 0
}

// Fills a row with the numbers a photon's wave is drawn from at a time on the bench's clock. The point it collapses
// to is where the photon is found: in its slit for a measured photon and where it lands for one that passes. Its
// height is its particle's as the collapse begins, so the point stays put while the wave shrinks to it: a measured
// photon's particle flies off from there at once, and for one that passes it is the height its dot lands at
export function writeRow(row: PacketRow, photon: Photon, time: number): void {
  row.travelled = waveSpeed * packetAge(photon, time)
  row.behind = passes(photon) ? 1 : 0
  row.weight = collapseWeight(photon, time)
  row.narrowing = collapseNarrowing(photon, time)
  row.centreAcross = settled(photon.collapseAcross)
  row.centreAlong = settled(photon.collapseAlong)
  row.centreHeight = settled(particleHeight(photon, photon.collapseAt))
}

// How much a row's light counts at a bench point: its weight, under the window its collapse narrows about the point
// it collapses to. The distance is taken in height as well, so a wave collapsing to a point above or below the beam's
// plane leaves that plane as it shrinks. The wave's shaders weigh each row with a twin of this, so the two must be
// changed together
export function rowWeight(row: PacketRow, across: number, along: number, height: number): number {
  const toAcross = across - row.centreAcross
  const toAlong = along - row.centreAlong
  const toHeight = height - row.centreHeight
  const distanceSquared = toAcross * toAcross + toAlong * toAlong + toHeight * toHeight
  return row.weight * Math.exp(-distanceSquared * row.narrowing)
}

// Whether a photon's wave is behind the barrier at a time: from when its fate lets it through both slits, which is
// settled as its packet's front reaches them, until its collapse onto the screen is over. A measured photon's wave
// never is, and one still undecided has not reached the slits
export function waveBehind(photon: Photon, time: number): boolean {
  return photon.fate === 'through' && !collapsed(photon, time)
}
