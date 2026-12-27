## Ordering a preference group cannot move its numeric keys
- where: packages/prefs/src/order.ts:22 (orderPrefGroup)
- scenario: A group has children keyed by `1` and `2`, both supported preference path keys. Passing `{ '': ['2', '1'] }` computes that order and inserts the children in it, but ordinary object enumeration still yields `1` then `2`, so consumers walking the group's children draw the original order.
- evidence: read
- severity: low
- fix: packages/prefs-kernel/src/groups.ts, packages/prefs-kernel/src/helpers.ts
- size: design
- cause: child order represented by ordinary object property order
- confidence: sure

## An encoded scoped toggle can inherit the value it is turning off
- where: packages/prefs/src/prefBindings.ts:78 (usePrefToggle)
- scenario: A scoped italic toggle encodes on as `'italic'` and off as `undefined`, with a default of false and a read that decodes absence as false. Give it a split default whose shared member is `'italic'`, with no own member for the current mode. Clicking off passes `undefined` to the scoped write, which removes the current mode's own member and reveals the shared italic again. The toggle should explicitly hold the encoded empty member for this mode. This needs no disagreement between the default and encoding because the italic comes from the shared scope member.
- evidence: read
- severity: medium
- size: function
- cause: encoded absence passed as scoped member deletion
- confidence: sure

## Selection resets discard a row's explicit leaf definition
- where: packages/prefs/src/sources/selectionSource.ts:64 (createSelectionSource)
- scenario: Call the declared `reset([{ path: 'size', leaf: rowSize }])` on a selection whose path map describes size with default 10, where the row's leaf at that same path has default 20. With an editable value of 30, the reset writes a plan for 10. The explicit target form exists to apply the leaf the row draws, so the reset should use 20 and compare reset state against that leaf as well.
- evidence: read
- severity: medium
- fix: packages/prefs/src/sources/policy.ts, packages/prefs/src/sources/prefsSource.ts
- size: design
- cause: explicit reset targets reduced to path strings
- confidence: sure

## The stylesheet runner leaks its environment when initialization rejects
- where: packages/prefs/src/schemaModule.ts:122 (importSchemaModule)
- scenario: An app plugin creates an environment-specific plugin whose initialization hook rejects, for example while loading missing configuration. The runner awaits initialization before the try/finally, so its environment never gets closed. Editing the input and trying again creates another environment while the failed one has missed cleanup, including cleanup of any plugin initialized before the failure.
- evidence: read
- severity: medium
- size: line
- cause: initialization outside environment cleanup
- confidence: likely

## A relative edit can start from a different value than its alias row shows
- where: packages/prefs/src/sources/valuesSource.ts:75 (createValuesSource)
- scenario: A form has a local number at `size` defaulting to 10 and an alias whose overlay target is also `size` but defaults to 20. With no stored size, the alias row shows 20 using its target leaf. A relative update adding 2 uses the local leaf selected by `leafAt(path)` and writes 12. The update should start from the displayed 20 and write 22.
- evidence: read
- severity: medium
- fix: packages/prefs/src/sources/prefsSource.ts, packages/ui/src/components/Prefs/PrefsRow.tsx
- size: design
- cause: the update path loses the alias row's leaf
- confidence: sure

## Renaming a named preference type leaves the old name in its return type
- where: packages/prefs/src/type.ts:11 (namedPrefType)
- scenario: Given a reusable number leaf declared with `type: 'Length' as const`, `namedPrefType('Width', leaf)` returns a value with the runtime name `'Width'` whose `type` is still statically `'Length'`. The return type must replace the field that the implementation overwrites.
- evidence: read
- severity: low
- size: line
- cause: intersecting the old property type with string
- confidence: sure

## Edits to a virtual schema dependency can be missed during stylesheet generation
- where: packages/prefs/src/schemaModule.ts:133 (importSchemaModule)
- scenario: A Vite plugin loads a virtual dependency from a data file using `addWatchFile`, reads that data, then completes its load asynchronously. Save the data file between the read and completion. Even if Vite reports the change, the stylesheet plugin cannot match it to the pending sheet because the runner copies the plugin's watch files into `read` only during teardown. The stale CSS can then be cached until a second edit.
- evidence: read
- severity: low
- fix: packages/prefs/src/vite.ts
- size: function
- cause: plugin watch dependencies collected after evaluation
- confidence: likely

## Selection reset can mistake an encoded value for the default option
- where: packages/prefs/src/sources/selectionSource.ts:56 (createSelectionSource)
- scenario: Use an encoded enum with default option `'regular'`, where absent storage reads as regular and the stored token `'regular'` reads as compact. This is a valid encoding and the control can choose compact by writing that token. For a selected target holding the token, the default selection source passes the raw string to `prefIsAtReset`, which compares it to the displayed default string. It marks compact as already reset and skips the reset that should remove the token.
- evidence: read
- severity: medium
- size: function
- cause: stored token compared with the decoded default
- confidence: sure

## Files read

packages/prefs/src/open.ts
packages/prefs/src/order.ts
packages/prefs/src/pair.ts
packages/prefs/src/prefBindings.ts
packages/prefs/src/react.ts
packages/prefs/src/repairedOverrides.ts
packages/prefs/src/schemaModule.ts
packages/prefs/src/scopedUnit.ts
packages/prefs/src/selectors.ts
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

<!-- done: 8 findings, files read: 26 -->
