// How a view keeps its own copy of the screen's hits up to date. The simulation writes hit i at slot i % capacity of a
// ring, over the oldest once the ring is full, and counts the hits it has written since the screen was last wiped.
// A copy that has taken the first so many takes the rest each frame, and tells the GPU which stretches of its array
// changed, so that only those are sent

// A stretch of a typed array, as three's update ranges take it: the number it starts at, and how many numbers long
export interface Stretch {
  start: number
  count: number
}

// The first hit a copy that has taken this many must take now. Hits written more than a ring's length ago have been
// written over, so when more than that are new only the newest ring's worth are left to take
export function firstToCopy(copied: number, written: number, capacity: number): number {
  return Math.max(copied, written - capacity)
}

// Fills in the stretches of a ring's array that the hits from first up to, but not including, last are written to,
// each hit taking stride numbers, and returns how many of the two it filled. Hits that run past the ring's end start
// again at its beginning, which takes the second; a ring's worth or more is the whole array, in one. The stretches
// are passed in and filled in place, so that a copy made every frame makes nothing new
export function ringStretches(
  first: number,
  last: number,
  capacity: number,
  stride: number,
  stretches: readonly [Stretch, Stretch],
): number {
  const [opening, wrapped] = stretches
  const count = last - first
  if (count <= 0) return 0
  if (count >= capacity) {
    opening.start = 0
    opening.count = capacity * stride
    return 1
  }
  const start = first % capacity
  const end = start + count
  opening.start = start * stride
  opening.count = (Math.min(end, capacity) - start) * stride
  if (end <= capacity) return 1
  wrapped.start = 0
  wrapped.count = (end - capacity) * stride
  return 2
}
