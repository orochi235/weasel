## usePrefGroup's setter replaces a whole object leaf with the partial patch its type admits
- where: packages/prefs/src/hooks.ts:53 (usePrefGroup set / write)
- scenario: a group holds an object leaf `box` (value `{ w: 1, h: 2 }`). `PrefGroupPatch` types `box` as `PrefGroupPatch<V['box']> | V['box']` because its value is a `Record`, so `set({ box: { w: 5 } })` typechecks as a partial patch. At runtime `leaves.has('grp.box')` is true and `store.set('grp.box', { w: 5 })` writes the partial as the whole value, so `h` is dropped (then repaired to the default, or lost). It should either merge into the current value or the type should not offer a partial for a leaf.
- evidence: read
- severity: medium
- fix: packages/prefs/src/hooks.ts
- size: function
- cause: patch type recurses into leaf values; runtime does not
- confidence: likely

## checkPrefCondition drops `site.group` when it reports an item's showIf, so group-relative tests there go unchecked
- where: packages/prefs/src/conditionCheck.ts:137 (checkPrefCondition)
- scenario: the schema editor (`edit/conditionMarks.ts:26`) passes `{ group, within, itemShowIf: true }` for a list item's `showIf`. The `item-show` branch recurses with `{ within: site.within }` only, so `group` is lost. A `from: 'group'` test inside that condition then hits `site.group === undefined` in `testProblems` and returns `[]`: a test reading a path no leaf holds gets no `no-leaf` mark, though the same test on any other node does.
- evidence: read
- severity: low
- size: line
- cause: site rebuilt without `group`
- confidence: sure

## createDefaultsSource takes an auto selector's held value as its option even when that value is not a string; prefsCss falls back to the default
- where: packages/prefs/src/defaultsSource.ts:19 (createDefaultsSource, `own`)
- scenario: a selector leaf with `auto: { on: true }` and no `auto.value`: `unsetHeldOf` returns `undefined`. `prefsCss` (css.ts:131) guards with `typeof held === 'string' ? held : leaf.default`, but `createDefaultsSource` puts `undefined` in `own` as is. Then `get(selector)` reads `undefined`, so `prefsCssAttributes` over the defaults source gives `{ 'data-…': undefined }` (the attribute is set to the string "undefined"), and every leaf split by that selector is resolved with no option chosen rather than at the selector's default. The same question, "what option an unset selector holds", gets two answers in two places.
- evidence: read
- severity: low
- fix: packages/prefs/src/defaultsSource.ts, packages/prefs/src/css.ts
- size: function
- cause: duplicated unset-selector rule, guarded in one copy only
- confidence: likely

## kitSettingsCssOptions can give two different selectors the same attribute name
- where: packages/prefs/src/kitCss.ts:19 (kitSettingsCssOptions, attribute)
- scenario: with `at = 'kit'`, selector `kit.mode` is named from below `at`, giving `data-wzl-kit-mode`. A root-level selector `mode`, which is outside `at`, keeps its whole path and also becomes `data-wzl-kit-mode`. `prefsCssAttributes` then keeps only the last of the two (Object.fromEntries), and the blocks `prefsCss` writes for both selectors match the same attribute. So one selector's choice drives the other's values, and `KitSettingsFromPrefs` sets the attribute to the wrong option.
- evidence: read
- severity: low
- size: line
- cause: the names inside and outside `at` share one namespace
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
