## Stutter detection treats distinct words as inflections
- where: packages/labkit/src/config/stutter.ts:27 (grownFrom)
- scenario: A control labeled "Timer" under a "Time" heading is treated as repeating the heading because stripping the final e leaves "tim" and the remaining suffix is "er". The same heuristic fires for "Corner" under "Corn". These control names carry their own meaning and should remain separate rows.
- evidence: read
- severity: low
- fix:
- size: function
- cause: suffix matching accepts distinct words
- confidence: sure

## Export moves sections ahead of unsectioned controls
- where: packages/labkit/src/config/toPrefs.ts:130 (membersOf)
- scenario: Declare a sectioned Width followed by an unsectioned Name. ControlPanel draws Name first because its body emits loose rows before sections. The exported preference schema inserts the section before Name, so a preference form consuming that schema displays the controls in a different order.
- evidence: read
- severity: low
- fix:
- size: function
- cause: section placement follows the first member's declaration position
- confidence: sure

## Writes to indexed config records lose their value type
- where: packages/labkit/src/config/types.ts:353 (ConfigKeyNamed)
- scenario: A config has a levels field typed Record<string, number>. ConfigPath allows levels.dialogue, yet setConfig('levels.dialogue', 'loud') also typechecks. ConfigKeyNamed tests whether the broad index key extends the concrete segment, yields never, and ValueAtPath falls back to unknown. A write to that entry should require a number.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: key matching compares in the wrong direction for index signatures
- confidence: sure

## A shorter union variant erases the write type of a longer variant's path
- where: packages/labkit/src/config/types.ts:362 (ValueAtPathIn)
- scenario: For a shape field typed as { kind: 'flat'; size: number } | { kind: 'box'; size: { width: number } }, ConfigPath allows shape.size.width. A write to that path accepts a string because the flat variant's recursive ValueAtPath returns unknown and absorbs the box variant's number. By the declared contract the path should use the type of the variant that has it.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: recursive lookup applies the public unknown fallback before combining variants
- confidence: sure

## Active-state lookup uses the alias path in place of the target path
- where: packages/labkit/src/config/visible.ts:140 (isRowActive)
- scenario: Add shortcut: f.alias('snap') to a panel drawn over a schema with an active snap action. The panel's PrefsSource stateAt('shortcut') reports inactive unless the external schema also happens to have an active action at shortcut. With a local snap action, the lookup falls through and also returns false for shortcut. The alias state should follow the action it shows.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lookup skips alias resolution
- confidence: sure

## An alias chain can be reported visible while its renderer has no target
- where: packages/labkit/src/config/visible.ts:74 (statusAt)
- scenario: An instrument defines outer as an alias of middle, and middle as an alias of a live leaf, with a data showIf hiding middle. The status lookup follows raw schema aliases to the final leaf and reports outer visible. ControlRow resolves through the conditioned tree, where middle is absent, and outer displays an alias wiring fault. A conditional intermediary should produce a consistent visibility and target decision.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/statusAt.ts, packages/prefs/src/aliasTargets.ts
- size: function
- cause: status and rendering resolve chains against different trees
- confidence: sure

## Files read

packages/labkit/src/config/storedDefault.ts
packages/labkit/src/config/stutter.ts
packages/labkit/src/config/toPrefs.ts
packages/labkit/src/config/types.ts
packages/labkit/src/config/useConfigSchema.ts
packages/labkit/src/config/useResolvedConfig.ts
packages/labkit/src/config/visible.ts

<!-- done: 6 findings, files read: 7 -->
