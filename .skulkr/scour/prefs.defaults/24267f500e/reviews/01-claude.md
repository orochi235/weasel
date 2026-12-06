## createDefaultsSource takes a selector's unset value as its option without the string fallback prefsCss uses
- where: packages/prefs/src/defaultsSource.ts:19 (createDefaultsSource)
- scenario: a selector leaf (an enum other leaves' `scopes` name) that starts auto with no `auto.value`, or whose default is itself split, has a non-string `unsetHeldOf` (`undefined` or a `PrefScope`). `prefsCss` (css.ts:126) falls back to `leaf.default` for exactly this case, but `createDefaultsSource` puts the raw value in `own`. So `get(selector)` returns `undefined`/the scope object, `prefsCssAttributes(createDefaultsSource(schema))` writes the attribute as `"undefined"` or `"[object Object]"`, and every split leaf read through `own` (`values()` with no `at`, `get`) is weighed under an option that doesn't exist and falls to its shared value rather than the default option's value. One question, "what option does a selector stand at with nothing stored", gets two answers in two files.
- evidence: read
- severity: low
- fix: packages/prefs/src/defaultsSource.ts, packages/prefs/src/css.ts
- size: function
- cause: duplicated selector-default rule; cast instead of fallback
- confidence: likely

## prefsCssAttributes writes the text "undefined" for a selector that reads nothing
- where: packages/prefs/src/css.ts:169 (prefsCssAttributes)
- scenario: a store whose selector leaf reads `undefined` (an auto selector with no `auto.value`, as above) → `store.get(path) as string` is `undefined`, and `KitSettingsFromPrefs` hands it to `claimAttributes`, which calls `setAttribute(name, undefined)` and sets `data-…="undefined"`. The attribute should be left off or set to the option the root block assumes (`leaf.default`, per `prefsCss`'s `defaults`).
- evidence: read
- severity: low
- fix: packages/prefs/src/css.ts
- size: line
- cause: unchecked `as string` cast
- confidence: likely

## checkPrefCondition drops `site.group` when it recurses for an item's showIf
- where: packages/prefs/src/conditionCheck.ts:147 (checkPrefCondition)
- scenario: a caller passes `site = { within, itemShowIf: true, group: 'a' }` with a condition holding `from: 'group'` tests. The recursion passes only `{ within: site.within }`, so `testProblems` sees `site.group === undefined` and returns `[]` for every group-relative test: a bad path under `group` goes unreported on this one path, though it is checked when `itemShowIf` is unset. `checkPrefConditions` never sets `group`, so only direct callers hit it.
- evidence: read
- severity: low
- size: line
- cause: site rebuilt without all its fields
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

<!-- done: 3 findings, files read: 16 -->
