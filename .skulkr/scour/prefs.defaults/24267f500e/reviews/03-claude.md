## prefsCss writes a color with an unbalanced `(` or `[` verbatim, and the open block swallows every declaration and rule after it
- where: packages/prefs/src/css.ts:62 (cssValue, case 'color')
- scenario: a color leaf holding `rgb(255, 0, 0` (half-typed text, or a scoped value that never went through load-time repair) passes `UNSAFE_COLOR`, which screens `;{}'"\`, newlines and `/*` but not brackets. It is written as `--x: rgb(255, 0, 0;`. CSS parsing then consumes a function block up to the matching `)`, so the rest of the sheet (later declarations in the root block, and every `:where([data-…])` block) becomes part of that value and is lost. Expected: a value whose `(`/`[` don't balance is left out, as text that could end the rule already is.
- evidence: read (repair.ts only checks colors read from storage with `tryParseColor`; whether every live `set`/scope write is validated was not traced)
- severity: low
- size: line
- cause: the unsafe-text screen leaves out bracket balance
- confidence: likely

## checkPrefCondition drops `site.group` when it reports `item-show`, so a group-relative test in an item's `showIf` goes unchecked
- where: packages/prefs/src/conditionCheck.ts:146 (checkPrefCondition)
- scenario: a caller passes `site = { within: list, itemShowIf: true, group: 'look' }` with a condition `{ from: 'group', path: 'missing' }`. The recursive call gets `{ within: site.within }` only. `testProblems` then sees `site.group === undefined` and returns `[]`, so `no-leaf` is never reported. Expected: the same problems as without `itemShowIf`, plus `item-show`.
- evidence: read
- severity: low
- size: line
- cause: recursion rebuilds the site without `group`
- confidence: sure

## blendPref throws when no member's weight is positive but they are not all zero (negative or NaN weights)
- where: packages/prefs/src/blend.ts:55 (foldWeights), packages/prefs/src/blend.ts:15 (heaviest)
- scenario: members with weights `[-1, -1]` (or any NaN). `foldWeights` takes `most` as 0 (or NaN), divides, and filters out every member, which returns `[]`. `blendPref` passes the empty list to the blend. `heaviest` then calls `reduce` on an empty array and throws a TypeError, and `blendNumber` returns `-Infinity`. Expected: the leaf's default, or a clamp of the weights to 0, never a throw.
- evidence: read (whether a store path lets a non-positive weight through `weightsUnder` was not traced)
- severity: low
- fix: packages/prefs/src/blend.ts
- size: line
- cause: no guard for an empty fold
- confidence: likely

## runPrefsMigrations can write records and still return false, so watchPrefsVersion never flushes them
- where: packages/prefs/src/migrate.ts:131 (runPrefsMigrations, final records loop)
- scenario: the store's version record is already at target, and an older writer left an auto mark stamped below target with no held record behind it. The migration for that version writes a value into `due` for that path and keeps the path in `auto`. The value lands in `records`. The autoAt loop skips the path, since `records.has` is true, and the records loop `cache.set`s it without setting `wrote`. `stored === target`, so the function returns false. In `watchPrefsVersion`'s `migrate`, a false return leaves before `cache.flush()`, so the write is not persisted promptly. Expected: `wrote = true` for every `cache.set`/`cache.delete` in the records loop.
- evidence: read
- severity: low
- size: line
- cause: `wrote` not set in the records loop
- confidence: sure

## Files read
packages/prefs/src/KitSettingsFromPrefs.tsx
packages/prefs/src/aliasTargets.ts
packages/prefs/src/autoReset.ts
packages/prefs/src/blend.ts
packages/prefs/src/conditionCheck.ts
packages/prefs/src/css.ts
packages/prefs/src/defaultsSource.ts
packages/prefs/src/edit.entry.ts
packages/prefs/src/heading.ts
packages/prefs/src/hooks.ts
packages/prefs/src/hostAttributes.ts
packages/prefs/src/index.ts
packages/prefs/src/kinds.ts
packages/prefs/src/kitCss.ts
packages/prefs/src/merge.ts
packages/prefs/src/migrate.ts

<!-- done: 4 findings, files read: 16 -->
