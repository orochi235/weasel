## createDefaultsSource takes a selector's unset value raw, where prefsCss falls back to its default
- where: packages/prefs/src/defaultsSource.ts:19 (createDefaultsSource)
- scenario: an enum selector that starts auto (`auto: { on: true }`) with no `auto.value`: `unsetHeldOf` returns `undefined`. `prefsCss` (css.ts:160) answers the selector's default selection as `typeof held === 'string' ? held : leaf.default`, but `createDefaultsSource` puts `held.get(path) as string`, which is `undefined`, into `own`. So `get(selector)` returns `undefined`, `prefsCssAttributes(createDefaultsSource(schema))` writes the attribute as the string `"undefined"`, and the non-selector leaves are weighed under a selection naming no option. The two places that answer "the selector's choice at defaults" give different answers.
- evidence: read (snapshot.ts:78-86 autoHeldOf returns undefined with no auto.value)
- severity: low
- fix: packages/prefs/src/defaultsSource.ts, packages/prefs/src/css.ts
- size: function
- cause: duplicated default-selection logic, one without the fallback
- confidence: likely

## blendPref's doc says a member set with no weight reads the default, but the code blends them all at equal weight
- where: packages/prefs/src/blend.ts:62 (blendPref)
- scenario: `blendPref(numberLeaf{default: 5}, [{value: 1, weight: 0}, {value: 3, weight: 0}])`: the doc says "the leaf's default where none weighs anything" (5). `foldWeights` turns every weight into 1 and the result is 2. A one-member list with weight 0 returns that member's value, not the default either. The only case that returns the default is an empty list. The doc and `foldWeights`' own comment ("all at equal weight") say opposite things.
- evidence: read
- severity: low
- fix: packages/prefs/src/blend.ts
- size: line
- cause: doc out of step with foldWeights
- confidence: sure

## runPrefsMigrations writes a migrated value over an auto mark that is already at the current version
- where: packages/prefs/src/migrate.ts:146 (runPrefsMigrations)
- scenario: the store holds `a` as an old value record (version 0), and `b` as an auto mark stamped at target 1 (written by a current build). Migration 0→1 renames `a`→`b`. `current` holds only value records, so the guard `if (current.has(name)) continue` misses `b`, and `cache.set('b', stampRecord(value, 1))` replaces the current auto mark. The comment says a record already at this version is newer than anything a migration carries onto its path, so the mark should stay.
- evidence: read
- severity: low
- size: line
- cause: `current` leaves out auto marks already at target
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
