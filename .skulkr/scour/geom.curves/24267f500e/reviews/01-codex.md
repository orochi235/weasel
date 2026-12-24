# geom.part1_2 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered BVH storage and caching, Bézier and spline helpers, easing, flattening, path intersections, and scale conversion.

## The geometric mean can lose a finite scale to intermediate overflow or underflow

Low severity. Confirmed by source inspection in `packages/geom/src/meanScale.ts` and by checking the arithmetic in Node. Multiplying the axis scales before taking the square root can overflow to infinity or underflow to zero even when their geometric mean is finite and nonzero. For instance, equal scales of 1e200 and 1e-200 should each return their original magnitude, but currently return infinity and zero respectively. Consumers can therefore resolve a finite stroke width to zero or infinity. Compute the geometric mean without letting the axis product exceed the representable range.
