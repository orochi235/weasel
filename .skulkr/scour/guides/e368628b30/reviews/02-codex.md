# guides — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. Static review covered ruler placement and ticks, guide edits, snap-source geometry and caching, and distance readouts.

## Containment measurements can be drawn away from the box they measure to

Low severity. Confirmed by source inspection in `packages/guides/src/spacingHints/distance.ts` at `measureAxis`. If one box contains the other along the measurement axis and their cross-axis extents partly overlap, the containment branch places both dimension lines at the inner box's cross-axis midpoint. That midpoint can be outside the shared extent and outside the outer box. The values still measure to the outer box's edges, but the dimension lines can end in empty space without a leader, obscuring which edges they reference. Place the containment dimensions within the shared extent.
