# Single review pass for `animator`

> Dealt by skulkr from a review of `animator`: the findings below are those in this part's files.

Snapshot `6d6307fe81b58c1492ed470f0426aefea8d1e915`. Scope is the 35 files assigned to `animator` by Skulkr's partition calculation at this commit.

| Pass | Focus | New | Distinct |
|---:|---|---:|---:|
| 1 | Animation lifecycle and interruption | 1 | 1 |

Stopped at the requested one-pass limit.

### 1. Synchronous loop advancement can leave the active child untracked

[loop.ts](packages/animator/src/loop.ts#L79) · Low · Source-traced

The loop passes factories a continuation without requiring it to be deferred. If a factory advances synchronously and the next factory returns an animation that is still running, the outer factory's return overwrites the tracked handle for that running animation. Pausing or canceling the loop can then affect the earlier handle while the current animation keeps running.

No runtime tests were run.
