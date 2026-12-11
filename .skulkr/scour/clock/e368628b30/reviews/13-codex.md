# Weasel single-pass review of clock

Snapshot `6d6307fe81b58c1492ed470f0426aefea8d1e915`. Scope is the 13 files in the pinned `clock` area under `packages/clock/src`.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Run and pass transitions, playhead holds, registry changes, and frame-loop wakeups | 1 |

## D1. A playing clock can stay frozen when its offscreen target is cleared

- Where `packages/clock/src/useClockLoop.ts:123` (the sleeping loop's target check)
- Severity medium
- Scenario A playing, non-shared clock has one offscreen target and no other clock is requesting frames. Its target callback changes from the offscreen element to `null` without a registry change, such as when a ref is cleared. The frame loop treats unresolved targets as visible, so the clock should resume. The timer only requests a frame for a previously unobserved element, and it stops polling once the target stops qualifying as offscreen. Unless another event requests a frame, the clock remains frozen.
- Evidence Static trace through the visibility predicate at lines 24–29, the target predicate at lines 36–43, and the timer at lines 120–127. No runtime probe.

Stopped after the requested single pass.
