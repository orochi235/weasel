# Findings: area `modes`

No defects found that I would defend to a fixer. Checked and cleared:

- `decorations.ts` register/release stacks: a release after its stack was emptied and deleted is a no-op; a buried release keeps the live painter; `getVersion` stays monotonic (registry version + local count).
- `decorations.ts` / `scopingLayer.ts` relay subscription: torn down when the last listener leaves, re-armed on the next; double unsubscribe is safe given `createEmitter`'s token check. Shared-listener behavior is ruled in `docs/unruled.md` (2026-11-10).
- `registry.ts`: `createReflectable` is Map-backed, so `__proto__` / `constructor` ids are safe; duplicate and unknown-initial checks throw; `setMode` to the active mode does not bump.
- `scopingLayer.ts`: `dimAlpha` NaN falls back, ±Infinity clamps to [0, 1].
- `presets/default.ts`: Enter shared by path-edit entry and strict-mode commit is handled by `canEnter` in routing; bare `C` for crop never reaches an editable element (routing filters those keys).

## Files read
packages/modes/src/capabilities.ts
packages/modes/src/decorations.ts
packages/modes/src/eligibility.ts
packages/modes/src/index.ts
packages/modes/src/modeDefinition.ts
packages/modes/src/pbt.fixture.ts
packages/modes/src/presets/default.ts
packages/modes/src/registry.ts
packages/modes/src/scopingLayer.ts

<!-- done: 0 findings, files read: 9 -->
