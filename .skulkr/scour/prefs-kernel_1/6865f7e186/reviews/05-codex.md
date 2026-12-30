## Run-only preference actions are inert in menus despite the documented firing contract
- where: packages/prefs-kernel/src/action.ts:40 (PrefAction)
- scenario: Put a typed `{ kind: 'action', name: 'Reset', description: '', default: undefined, run: reset }` in a menu schema. The form invokes `reset`, but routing's `actionRows` in `packages/routing/src/menus/resolveMenu.ts` creates an inert menu item. The action contract should describe which surfaces support `run` so consumers can use a registered action in the menu.
- evidence: read
- severity: medium
- fix: packages/prefs-kernel/src/action.ts
- size: line
- cause: surface restriction omitted from the action contract
- confidence: sure

## Nonlinear units can turn a slider's infinity stop into a finite value on read or write
- where: packages/prefs-kernel/src/displayBounds.ts:36 (prefDisplayBounds)
- scenario: Use the existing reciprocal-unit case from `packages/prefs-schema/src/helpers.test.ts`, with `min: 2`, `endless: 'max'`, and `toDisplay` and `fromDisplay` both `n => 1 / n`. The bounds advertise a display minimum infinity stop. The number field sends display `-Infinity` through the reciprocal and writes `-0` instead of stored `+Infinity`. A stored `+Infinity` shows as finite zero. The ordinary finite conversion and the infinity sentinels need separate handling.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/prefField.tsx, packages/routing/src/menus/valueRows.ts
- size: function
- cause: infinity endpoint reversal is applied only to metadata
- confidence: sure

## Rounded display bounds can fail their own storage check
- where: packages/prefs-kernel/src/displayBounds.ts:103 (shownBound)
- scenario: A number's `minAt` adds two sibling decimal settings holding 0.1 and 0.2, yielding 0.30000000000000004. With `unit: { scale: 1, places: 1 }`, the candidate 0.3 fails `keeps` but `wholeBy` snaps the same candidate back to 3 quanta. The field can submit that out-of-bounds 0.3. The nearest displayed minimum that meets this resolved bound is 0.4.
- evidence: read
- severity: low
- fix: packages/prefs-kernel/src/displayBounds.ts
- size: function
- cause: tolerance fallback reselects a candidate rejected by the inverse check
- confidence: sure

## A builder's optional encoding makes stored values appear to be plain booleans
- where: packages/prefs-kernel/src/build.ts:18 (PrefBuiltLeaf)
- scenario: A schema factory accepts `rest: { description: string; encoding?: { read: (value: unknown) => boolean; write: (on: boolean) => 0 | 1 } }` and forwards it to `pref.boolean('Grid', false, rest)`. A caller supplies the encoding. The control writes 0 or 1, but the builder preserves the optional modifier and `PrefHeldValueOf` requires a definitely present encoding, so the typed stored value is still `boolean`. Consumers can write code against the wrong value type.
- evidence: read
- severity: medium
- fix: packages/prefs-kernel/src/paths.ts
- size: design
- cause: storage type inference treats optional encoding as absent
- confidence: sure

## A target action's explicit button label overrides the alias's own name
- where: packages/prefs-kernel/src/alias.ts:53 (prefAliasedLeaf)
- scenario: Alias a registered action with `name: 'Reset document'` and `label: 'Reset'` as `name: 'Restore defaults'`. The merge replaces the target's name but leaves its explicit label. Both `useLeafAction` and menu `actionRows` choose that label first, so the alias button still reads “Reset” although the alias's declared name should rename its row.
- evidence: read
- severity: medium
- fix: packages/prefs-kernel/src/alias.ts
- size: function
- cause: merge renames the action without clearing its higher-priority label
- confidence: sure

## A nonlinear step can be measured across a pole outside the stored range
- where: packages/prefs-kernel/src/displayBounds.ts:87 (nonlinearStep)
- scenario: Use the reciprocal unit supported by the number-bound tests with a negative stored range, `min: -4`, `max: -0.5`, `default: -0.5`, and `step: 1`. The code measures from -0.5 to +0.5 across zero and reports a display step of 4, larger than the whole displayed range. A step into the legal range, from -0.5 to -1.5, has display distance 4/3. The slider jumps to the other end on the first inward key step.
- evidence: read
- severity: low
- fix: packages/prefs-kernel/src/displayBounds.ts
- size: function
- cause: default step probe ignores the declared bounds
- confidence: sure

## Files read

packages/prefs-kernel/src/action.ts
packages/prefs-kernel/src/action.typetest.ts
packages/prefs-kernel/src/alias.ts
packages/prefs-kernel/src/bounds.ts
packages/prefs-kernel/src/build.ts
packages/prefs-kernel/src/condition.ts
packages/prefs-kernel/src/condition.typetest.ts
packages/prefs-kernel/src/displayBounds.ts
packages/prefs-kernel/src/groupConditions.ts
packages/prefs-kernel/src/groupConditions.typetest.ts
packages/prefs-kernel/src/groups.ts

<!-- done: 6 findings, files read: 11 -->
