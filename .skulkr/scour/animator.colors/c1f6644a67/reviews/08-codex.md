# animator_1 review

- Main revision: `effc2d7db0de8bd74b3e54c13aa3274d998afb6f`
- Passes: 1
- Verification: source inspection
- Scope: public animation helpers, color overrides, loop control, element targets, and rig helpers.

## Findings

1. **A color cycle can survive cancellation during its own startup.** The cycle installs its override and then registers a keep-alive with `end` as its cancellation callback (`packages/animator/src/colorCycle.ts:80`). Animator registration emits a start event synchronously (`packages/animator/src/engine/table.ts:230`). If a start observer calls `cancelAll`, `end` marks the cycle canceled and calls `unsubscribe` before that variable has initialized (`colorCycle.ts:86`). Cleanup aborts before clearing the override, leaving the color function installed after its animation has been canceled.
