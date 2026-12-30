## An optional builder description overwrites the required empty-string default
- where: packages/prefs-kernel/src/build.ts:26 (builtLeaf)
- scenario: A caller forwards optional help text with `pref.boolean('Grid', true, { description: settingsHelp?.grid })`. With no help text, the options type accepts the explicit undefined and the merge returns `description: undefined`, though the result promises a string. Reading its length throws, and serializing the schema omits a field the builder promises to fill with an empty string.
- evidence: read
- severity: low
- fix:
- size: line
- cause: an undefined option overwrites the required description
- confidence: sure

## Builders lose the stored value type when encoding is passed through an optional option
- where: packages/prefs-kernel/src/build.ts:19 (PrefBuiltLeaf)
- scenario: A caller builds an Italic toggle from a shared options object typed `{ encoding?: PrefBooleanEncoding }` that holds an encoding writing `'italic'` and `'normal'`. The builder copies the encoding and preserves its optional property in the result. `PrefHeldValueOf` matches only a required encoding and consequently tells the caller that the field stores booleans, even when the surface writes strings.
- evidence: read
- severity: medium
- fix: packages/prefs-kernel/src/paths.ts
- size: design
- cause: possibly encoded and plain leaves share a type that is interpreted as plain
- confidence: sure

## An alias name cannot rename an action that declares a button label
- where: packages/prefs-kernel/src/alias.ts:53 (prefAliasedLeaf)
- scenario: Give a registered action leaf `label: 'Reset all settings'`, then put an alias named `'Reset'` in a compact form. The projection replaces `name` but copies the target's `label`. `useLeafAction` and the single-action menu row both choose that label ahead of the alias's name, so the alias still reads “Reset all settings” despite declaring its own name.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the target label retains precedence over the alias name
- confidence: sure

## A group-aware condition reader still triggers the unresolved-group warning
- where: packages/prefs-kernel/src/condition.ts:182 (prefConditionHolds)
- scenario: A caller evaluating a reusable group's condition directly passes a `PrefConditionReader` that handles `from: 'group'` by reading that group's values. The evaluator passes the scope to the callback and gets the right answer, but first warns that the path will be read from the root. The condition API explicitly passes the scope to custom readers, which can resolve it themselves.
- evidence: read
- severity: low
- fix: packages/prefs-kernel/src/judge.ts
- size: function
- cause: the warning runs before the code knows how the reader interprets scope
- confidence: sure

## A display bound can keep a value already rejected by its stored-bound check
- where: packages/prefs-kernel/src/displayBounds.ts:98 (shownBound)
- scenario: With a minimum computed from two decimal settings `0.1 + 0.2`, a maximum of 1, and a unit of `{ scale: 1, places: 1 }`, the stored minimum is 0.30000000000000004. The reverse-conversion check correctly rejects 0.3. The tolerance in `wholeBy` then returns the same rejected tenth. The number field can clamp to and write 0.3, below the minimum, although 0.4 is the first permitted displayed tenth.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fuzzy rounding overrides the failed reverse-conversion check
- confidence: sure

## A reciprocal unit renders an endless stop that writes zero
- where: packages/prefs-kernel/src/displayBounds.ts:36 (prefDisplayBounds)
- scenario: Use the reciprocal conversion from the package's display-bounds tests, with stored bounds 2 to 10 and `endless: 'max'`. The returned bounds advertise the displayed lower endless stop. Selecting it sends negative infinity through `fromDisplay`, which returns negative zero rather than the stored positive infinity it represents. Starting with stored positive infinity also displays zero through `toDisplay`, losing the endless state on read.
- evidence: read
- severity: medium
- fix: packages/prefs-kernel/src/unit.ts, packages/ui/src/components/Prefs/prefField.tsx, packages/routing/src/menus/valueRows.ts
- size: design
- cause: the end flag is swapped but the infinity sentinel is converted as an ordinary number
- confidence: sure

## An alias drops its own full-width row setting
- where: packages/prefs-kernel/src/alias.ts:53 (prefAliasedLeaf)
- scenario: Add a `block: true` alias to a normal text field so its copy spans the form. The alias accepts the documented row layout option through `PrefBase`, but its projection keeps the target's `block` value and ignores the alias's. `PrefsRow` receives this projection and draws the alias with a label column.
- evidence: read
- severity: low
- fix:
- size: line
- cause: alias projection omits its block override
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

<!-- done: 7 findings, files read: 11 -->
