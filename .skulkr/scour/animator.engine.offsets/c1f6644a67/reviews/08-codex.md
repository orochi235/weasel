# animator.engine_4 review

- Main revision: `effc2d7db0de8bd74b3e54c13aa3274d998afb6f`
- Passes: 1
- Verification: source inspection
- Scope: lanes, offset math and target motion, parked values, and physics animation.

## Findings

1. **An infinite target tween without a tick callback cannot finish when played backward.** The target tween schedules its first tick at its duration when no callback is present, including when that duration is Infinity (`packages/animator/src/engine/offsetTween.ts:84`). Its backward completion check lives inside the tick, but the scheduler only moves animations with a finite due time into the per-frame rewind queue (`packages/animator/src/engine/schedule.ts:133`). The handle therefore remains active even when played back to its start.
