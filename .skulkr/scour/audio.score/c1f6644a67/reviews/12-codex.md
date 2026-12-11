# Single review pass for `audio`

> Dealt by skulkr from a review of `audio`: the findings below are those in this part's files.

Snapshot `6d6307fe81b58c1492ed470f0426aefea8d1e915`. Scope is the 47 files assigned to this area in the regenerated partition.

| Pass | Focus | New | Distinct |
|---:|---|---:|---:|
| 1 | Scheduler fallbacks, resume handling, and audio resource lifetimes | 1 | 1 |

Stopped at the requested one-pass limit.

### 1. Worker fallback restarts the delay of an already scheduled audio tick

[tickTimer.ts](packages/audio/src/tickTimer.ts#L87) · Low · Source-traced

If the timer worker fails asynchronously, the fallback rearms every pending timer using its full original delay. Time spent waiting for the worker is lost. A scheduling tick that was already due can therefore be delayed by another full timer interval, which can put a queued audio event past its scheduling window. The fallback preserves the callback but does not preserve its deadline.

No runtime tests were run.
