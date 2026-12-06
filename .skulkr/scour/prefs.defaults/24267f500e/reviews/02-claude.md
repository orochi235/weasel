## Default CSS property names collide for distinct paths, so one leaf's value silently overwrites another's
- where: packages/prefs/src/css.ts:43 (kebab), used by prefsCss default `property` and `attribute`
- scenario: a schema with a leaf `look.gridGap` and a group `look.grid` holding `gap` → both are written as `--look-grid-gap` in the same block; the later declaration wins and the first leaf has no reachable property. Same for selector attributes (`data-…`). Nothing warns. Should either escape the case boundary distinctly from `.` or detect and report the clash.
- evidence: read
- severity: low
- size: function
- cause: non-injective name mapping
- confidence: sure

## checkPrefCondition drops `site.group` on the item-show path, so a `from: 'group'` test there goes unchecked
- where: packages/prefs/src/conditionCheck.ts:153 (checkPrefCondition)
- scenario: a caller passes `site = { within: list, itemShowIf: true, group: 'a.b' }` with a condition containing `{ from: 'group', path: 'x' }` → the recursive call is made with `{ within: site.within }` only, so `testProblems` sees `site.group === undefined` and returns no problems for that test, while the same condition with `itemShowIf` unset is checked against `a.b.x`. The recursion should pass `{ ...site, itemShowIf: false }`.
- evidence: read
- severity: low
- size: line
- cause: site rebuilt instead of spread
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

<!-- done: 2 findings, files read: 16 -->
