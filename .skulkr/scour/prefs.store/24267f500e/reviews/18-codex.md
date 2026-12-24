## A pair chain stops when two declarations name the same partner
- where: packages/prefs/src/pair.ts:32 (pairRuns)
- scenario: Put A, B, C, D next to one another. A pairs with [B, C] and B pairs with [C, D]. The row map assigns all four to A. The run's expected order becomes B, C, C, D after it reads B, so it stops before D even though D is the next distinct partner on the same row.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: repeated partners occupy positions in the expected run
- confidence: sure

## Clearing the last stored scope member restores a nonempty scoped default
- where: packages/prefs/src/storeWrites.ts:121 (prefWrites)
- scenario: Give a clearable preference an open scope on the selected mode, an undefined plain default, and a defaultScope with a value only for dark. Setting the preference to undefined in dark drops its sole member and deletes the record. The store immediately reads dark's defaultScope value again, so the clear operation cannot leave that option empty.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: empty edited scope collapses to an unset record
- confidence: sure

## Legacy selector cycles make an enum disagree with the preferences it selects
- where: packages/prefs/src/snapshot.ts:156 (createSnapshots)
- scenario: Open older records where enum A, default a0, stores a scope by B with a1 under b1, and enum B stores b1 under A's a0. Neither enum declares a scope in today's schema, so both legacy records are readable. With A visited first, cycle handling fixes the effective selection at a0 and resolves B to b1, but building the snapshot folds A again and publishes a1. A third preference scoped by A still reads its a0 member, and a hypothetical read with an empty selection reports A as a0.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: snapshot independently folds selectors after resolving their effective selection
- confidence: sure

## A layout alias cannot reset through another layout alias when an overlay is present
- where: packages/prefs/src/sources/policy.ts:27 (sourceResetPlan)
- scenario: A layout has an alias A pointing to its alias B, and B points to an edited setting in the overlay. The documented alias-of-alias lookup should follow B. The resolver chooses the overlay as soon as it sees alias B, finds no leaf there at B, and produces no reset write for A.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: overlay lookup discards intermediate local aliases
- confidence: sure

## Vite builds the defaults stylesheet under the runner's mode instead of the application's mode
- where: packages/prefs/src/vite.ts:100 (buildSheet)
- scenario: A schema module sets a default from import.meta.env.MODE, for example using one value for staging and another for development. A Vite build run with --mode staging transforms the app's import of the schema for staging, but the separate runner import used to generate CSS receives no mode and uses its own default. The built stylesheet and the app then start with different defaults.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: resolved Vite mode is omitted from the runner configuration
- confidence: likely

## Files read

packages/prefs/src/open.ts
packages/prefs/src/order.ts
packages/prefs/src/pair.ts
packages/prefs/src/prefBindings.ts
packages/prefs/src/react.ts
packages/prefs/src/repairedOverrides.ts
packages/prefs/src/scopedUnit.ts
packages/prefs/src/snapshot.ts
packages/prefs/src/sources/policy.ts
packages/prefs/src/sources/prefsSource.ts
packages/prefs/src/sources/selectionSource.ts
packages/prefs/src/sources/valuesSource.ts
packages/prefs/src/splitCheck.ts
packages/prefs/src/stamp.ts
packages/prefs/src/store.auto.fixture.ts
packages/prefs/src/store.ts
packages/prefs/src/storeWrites.ts
packages/prefs/src/tabRuns.ts
packages/prefs/src/tags.ts
packages/prefs/src/testing/editAssetSet.ts
packages/prefs/src/type.ts
packages/prefs/src/usePrefsStore.ts
packages/prefs/src/vite.ts
packages/prefs/src/weightAxes.ts

<!-- done: 5 findings, files read: 24 -->
