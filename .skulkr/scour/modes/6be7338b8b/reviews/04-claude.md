# Findings: modes

No defects found that I would defend to the fixer. Checked and cleared:

- `createModeDecorations` register/release: a stale release after a stack empties and is recreated finds `indexOf === -1` and does nothing; a buried release removes only its entry; `getVersion` is the sum of two monotonic counters, so it is monotonic and never repeats.
- `subscribe` in decorations and `createScopingDim`: the emitter dedupes a listener by identity, so `listeners.size` tracks distinct listeners correctly; re-subscribing `relay` during an emit gets a new token and is skipped in that pass (the emitter checks the token). The two-subscription behavior is ruled in `docs/unruled.md` (2026-11-10).
- `createModeRegistry`: backed by a `Map` (`createReflectable`), so `__proto__`/`constructor` ids are safe; duplicate and unknown ids throw as documented. Not copying an app's definitions is ruled (2026-11-20).
- `createScopingDim`: NaN, ±Infinity and out-of-range `dimAlpha` are held to [0, 1] or the default, as documented.
- Preset freezing (`frozen`) on the shared `DISCARD` object is idempotent; deep freezing is ruled (2026-11-20).
- `capabilitiesAllowed` / `eligibleForMode` / `isToolEligible` / `isContributionEligible` agree on undefined and empty tags.
- `pbt.fixture.ts`: a non-numeric `WEASEL_PBT_RUNS` falls back to `n`.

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
