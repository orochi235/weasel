# Findings: area `modes`

## DEFAULT_MODES ships entry keys that collide with strict modes' commit key, and path-edit's entry wins the tie
- where: packages/modes/src/presets/default.ts:45 (PATH_EDIT.entry.shortcut 'Enter'; also CROP.entry 'C' at :98)
- scenario: a canvas installs `createModeShortcutsContribution(createModeRegistry({ modes: DEFAULT_MODES, … }), { enter, canEnter })` with a `canEnter` that only checks for a target (a path is selected), as its doc invites ("A mode that needs a target it doesn't have answers no"). The user selects a path, presses Mod+Alt+T, transforms, and presses Enter to commit. Path-edit's entry binding (`mode: { not: 'path-edit' }`) and free-transform's commit binding (`mode: 'free-transform'`) both hold, so they tie through taxonomy step 4 and fall to registration order. `DEFAULT_MODES` lists PATH_EDIT ahead of FREE_TRANSFORM, so the entry action is pushed first and Enter enters path-edit instead of committing the transaction. With `canEnter` given, the pair is marked `yields` and `reportRouteConflicts` never reports it. CROP's bare `C` entry is live in the same way inside free-transform, so pressing C leaves the transaction for crop without a commit or cancel. Without `canEnter` the collision is only reported as a route conflict. apps/draw avoids it only because its own `canEnter` refuses any mode but `normal` (apps/draw/src/modality/shortcuts.ts:33). The shipped preset should not need every consumer to add that guard: entry keys should be gated off inside a strict mode, or the strict modes' leaving keys should outrank them.
- evidence: read (default.ts, routing/src/contributions/modeShortcuts.ts:70-87, docs/taxonomy.md ranking table steps 4-5 and the `yields` paragraph)
- severity: medium
- fix: packages/modes/src/presets/default.ts, packages/routing/src/contributions/modeShortcuts.ts
- size: function
- cause: entry rule `{ not: mode.id }` stays live inside a strict mode; the tie is broken by preset order
- confidence: likely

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

<!-- done: 1 findings, files read: 9 -->
