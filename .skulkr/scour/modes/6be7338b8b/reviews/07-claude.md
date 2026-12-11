# Findings: area `modes`

No defects found. Checked and cleared:

- Prototype-keyed ids (`__proto__`, `constructor`, `toString`) all go through a `Map` (the reflectable's `stacks`, decorations' `painters`) or a `Set` (`allowedCapabilitiesOf`). No lookup walks the prototype chain.
- `getVersion` in decorations and in the scoping dim is the sum of two monotonic counters, and every bump raises one of them, so it stays strictly monotonic.
- Subscribing through a relay with the emitter's token check means a listener shared with the registry keeps its registry subscription when it leaves. A double unsubscribe or a duplicate subscribe does not drop the registry subscription early.
- The deep-frozen presets (`NORMAL.allows.push` throws) and app definitions that are neither copied nor frozen are already ruled in `docs/unruled.md` (2026-11-20).
- The shared `Enter` (path-edit's entry key, and the commit key for free-transform and crop) is resolved in `@weasel-js/routing`'s `createModeShortcutsContribution`, which reports it as a conflict or yields through `canEnter`. That file is outside this area.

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
