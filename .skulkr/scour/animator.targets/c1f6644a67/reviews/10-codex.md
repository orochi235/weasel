# animator_3 review

- Main revision: `effc2d7db0de8bd74b3e54c13aa3274d998afb6f`
- Passes: 1
- Verification: source inspection
- Scope: targets, target tables, trim registry, public types, and the React animator hook.

## Findings

1. **A throwing cancellation callback can prevent the hook from clearing its overrides.** The unmount effect calls `cancelAll()` before clearing the color and trim registries (`packages/animator/src/useAnimator.ts:109`). The animator table retires the animations and then rethrows a cancellation error (`packages/animator/src/engine/table.ts:284`). The exception skips both registry clears, so consumers that still hold either registry can observe stale overrides after the hook's cleanup.
