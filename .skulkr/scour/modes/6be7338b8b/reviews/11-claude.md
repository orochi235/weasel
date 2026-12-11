# Findings: area `modes`

## The default preset's PATH_EDIT entry key (Enter) is also FREE_TRANSFORM's and CROP's commit key
- where: packages/modes/src/presets/default.ts:43 (PATH_EDIT.entry.shortcut), :61, :94 (commit shortcuts)
- scenario: a host installs `createModeShortcutsContribution(createModeRegistry({ modes: DEFAULT_MODES, ... }), { enter, commit, ... })` without `canEnter` (it is optional). In free-transform or crop mode, Enter now has two live ambient bindings: `mode.path-edit.entry` (gated `mode: { not: 'path-edit' }`, live, and `yields: false` because `canEnter` is absent) and `mode.free-transform.commit` / `mode.crop.commit` (gated on the active mode). The contribution's own doc says this pair is reported as a route conflict. Which binding wins depends on the dispatcher's ranking, so pressing Enter to commit a transform can enter path-edit instead. A preset billed as "ready to hand to `createModeRegistry`" ships a key clash that only an optional handler resolves.
- evidence: read (default.ts; packages/routing/src/contributions/modeShortcuts.ts:50-52, 73-77)
- severity: low
- fix: packages/modes/src/presets/default.ts, packages/routing/src/contributions/modeShortcuts.ts
- size: function
- cause: shared chord across entry and commit roles with an optional disambiguator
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
