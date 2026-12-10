# Single review pass for `animator.engine`

> Dealt by skulkr from a review of `animator.engine`: the findings below are those in this part's files.

Snapshot `6d6307fe81b58c1492ed470f0426aefea8d1e915`. Scope is the 33 files assigned to `animator.engine` by Skulkr's partition calculation at this commit.

| Pass | Focus | New | Distinct |
|---:|---|---:|---:|
| 1 | Frame timing, scheduled wakeups, and compositor handoff | 1 | 1 |

Stopped at the requested one-pass limit.

### 1. Two late frame timestamps can count the same elapsed time twice

[frame.ts](packages/animator/src/engine/frame.ts#L121) · Low · Source-traced

While only compositor animations are running, a clock read can advance elapsed time beyond pending frame timestamps. The first older frame preserves that clock position but clears the marker identifying the time already counted. If a second older timestamp arrives before the clock catches up, it can move the frame baseline backward. The next forward frame then advances playback over time the read had already counted. This matters for hosts delivering more than one buffered frame after an intervening clock read.

No runtime tests were run.
