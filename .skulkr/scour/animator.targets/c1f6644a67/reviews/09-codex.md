# animator_3 review

- Main revision: `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`
- Passes: 1
- Scope: target and table state, trim overrides, animation options, and the React animator hook
- Verification: source inspection

## Findings

1. **Released trim targets still return stale values.** The public contract says a resting target dropped by release or clear throws afterward (`packages/animator/src/trimRegistry.ts:81`). Release marks the slot as released, but only the setter checks that flag. The getter still returns the old slot value (`trimRegistry.ts:95`), and `createTarget` exposes it through `committed()` and idle target reads. A caller holding the dropped target can silently read a value that no longer represents the registry's trim override.
