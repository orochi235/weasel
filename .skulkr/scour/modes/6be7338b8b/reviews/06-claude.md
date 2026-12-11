# Findings: modes

No defects found that I would defend to the fixer.

What I checked and found to hold:
- `createModeDecorations` register and release: a release that empties a stack deletes it only while it is still the live stack, and releasing twice does nothing. `getVersion` is the sum of two counters that only go up, so it only goes up.
- `createScopingDim` and `createModeDecorations` subscription relays: the two-subscription behavior is ruled in `docs/unruled.md` (2026-11-10). The emitter dedupes listeners and gives each subscription its own token (`packages/registry/src/emitter.ts`).
- `createModeRegistry`: modes are stored in a `Map` (`createReflectable`), so `__proto__` and `constructor` ids are safe. Mutating an app's own definition after registering it is ruled (2026-11-20).
- The bare `'C'` entry key in the `CROP` preset: `matchKey` compares case-insensitively (`packages/gestures/src/ui/match.ts:78`), so a plain `c` press matches.
- The `Enter` that enters `PATH_EDIT` and the `Enter` that commits `FREE_TRANSFORM` and `CROP` use the same key. `createModeShortcutsContribution` handles this through `canEnter` and reports it as a route conflict (outside this area).
- `isContributionEligible` and `isToolEligible` give the same answer as routing's `liveScope` capability gate: all three call `capabilitiesAllowed`.
- The README's import of `@weasel-js/modes/presets/default`: `package.json` exports that path and `tsup.config.ts` builds it.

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
