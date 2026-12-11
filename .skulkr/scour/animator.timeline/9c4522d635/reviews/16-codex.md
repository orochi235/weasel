# Single review pass for `animator.timeline`

Snapshot `6d6307fe81b58c1492ed470f0426aefea8d1e915`. Scope is the 20 files assigned to `animator.timeline` by Skulkr's partition calculation at this commit.

| Pass | Focus | New | Distinct |
|---:|---|---:|---:|
| 1 | Timeline sampling, event boundaries, nested tracks, and booking | 1 | 1 |

Stopped at the requested one-pass limit.

### 1. Timeline windows can exclude a valid event immediately before the out point

[booking.ts](packages/animator/src/timeline/booking.ts#L29) · Low · Source-traced

A nested window includes every timestamp below its out point. The shared helper for firing and booking converts the exclusive endpoint to an inclusive one by subtracting a relative epsilon. For an out point of 200 ms, this rounds below the adjacent representable value, 199.99999999999997 ms. An event at that adjacent timestamp can be skipped even though it lies within the window.

No runtime tests were run.
