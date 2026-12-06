## checkPrefCondition drops `site.group` when it reports an item's `showIf`
- where: packages/prefs/src/conditionCheck.ts:153 (checkPrefCondition)
- scenario: `checkPrefCondition(cond, schema, { within: list, itemShowIf: true, group: 'look' })` where `cond` holds a `from: 'group'` test reading a path no leaf holds. The recursive call passes `{ within: site.within }` only, so `testProblems` sees `site.group === undefined` and returns no problems for every group-read test: the caller gets the `item-show` problem but loses the `no-leaf` / `value` problems it would get without `itemShowIf`. It should pass the rest of the site on (`{ ...site, itemShowIf: false }`).
- evidence: read
- severity: low
- size: line
- cause: site rebuilt from one field
- confidence: sure

## blendPref's doc and its weight folding answer "no member weighs anything" two ways
- where: packages/prefs/src/blend.ts:60 (blendPref), packages/prefs/src/blend.ts:52 (foldWeights)
- scenario: members `[{value: 1, weight: 0}, {value: 3, weight: 0}]` (nested weights that underflowed). blendPref's doc says it returns "the leaf's default where none weighs anything"; foldWeights instead gives every member weight 1, so a number leaf reads 2, not its default. A single member of weight 0 returns that member, a third answer. One of the doc and the code is wrong; a caller planning against the doc gets a blend.
- evidence: read
- severity: low
- size: line
- cause: doc not updated with the underflow rule
- confidence: sure

## KitSettingsFromPrefs hands the provider a fresh `{}` on every render when `at` holds nothing
- where: packages/prefs/src/KitSettingsFromPrefs.tsx:35 (KitSettingsFromPrefs)
- scenario: `<KitSettingsFromPrefs store={s} at="tree">` where the store holds no group at `tree` (or before one is added). `prefValueAt` returns `undefined`, `?? {}` makes a new object each render, and `KitSettingsProvider` gets a new `value`, so every `useKitSetting` consumer below re-renders on every render of the bridge's parent, though nothing changed. A module-level empty object would keep it stable.
- evidence: read
- severity: low
- size: line
- cause: unstable fallback object
- confidence: likely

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

<!-- done: 3 findings, files read: 16 -->
