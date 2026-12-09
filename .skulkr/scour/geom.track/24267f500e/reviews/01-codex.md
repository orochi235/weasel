# geom.part2_3 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered snap features, spline sampling, track shapes and placements, typed-array serialization, and view transforms.

## An empty arc or ellipse slice moves to the center of its source shape

Low severity. Confirmed by source inspection in `packages/geom/src/track/slice.ts` at `trackSlice`. For equal start and end fractions, the function already computes the source point at that fraction. The arc and ellipse branches discard it and create a zero-radius shape around the original center. The result's station is therefore off the original track, and equal start and end angles also mark it as closed. Keep the slice at the requested station with zero length and open semantics.
