# geom.part2_2 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered port curves, pose transforms, screen geometry, and snap query and resolution.

## Nearest-path snapping can miss a path within the screen-space radius

Medium severity. Confirmed by source inspection in `packages/geom/src/snap/pathSnap.ts` at `findPathSnaps`. The broad phase and final radius check use the view's per-axis scale, but the nearest fallback picks its candidate by unscaled world distance. With unequal axis scales, the nearest world point can fall outside the screen-space radius even when another point on the same segment is inside it. For a diagonal from (0, 0) to (10, 10), a probe at (0, 10) and scale (10, 1), the world midpoint is about 50 screen pixels away, while the screen-nearest point is under 10 pixels away. Minimize distance using the same metric as the radius check.
