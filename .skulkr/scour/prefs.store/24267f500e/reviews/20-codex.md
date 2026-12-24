## An alias reset can stop at a layout leaf instead of reaching the leaf it edits
- where: packages/prefs/src/sources/policy.ts:27 (sourceResetPlan)
- scenario: The layout has an ordinary leaf at `quick` and an alias at `shortcut` pointing to `quick`. In the overlay, `quick` is itself an alias to `settings.grid`. The alias row follows the overlay chain and edits `settings.grid`. Resetting that row resolves `quick` to the layout's ordinary leaf and plans the wrong write, leaving the edited grid value in place. Every link the alias row follows exists in the overlay.
- evidence: read
- severity: medium
- fix: packages/prefs/src/sources/policy.ts
- size: line
- cause: alias target lookup gives local leaves precedence over the overlay
- confidence: sure

## A repeated partner blocks the rest of a contiguous pair row
- where: packages/prefs/src/pair.ts:31 (pairRuns)
- scenario: Adjacent leaves are A, B, C, and D. A names B and C, and B names C and D. All four resolve to A's row in prefPairRows. The run consumes B and C but then expects C a second time, so D draws alone even though it immediately follows its row partners.
- evidence: read
- severity: low
- fix: packages/prefs/src/pair.ts
- size: function
- cause: partner queue includes paths already scheduled
- confidence: sure

## A legacy selector cycle can display a different option from the one the store uses
- where: packages/prefs/src/snapshot.ts:156 (createSnapshots)
- scenario: Two ordinary enum selectors A and B default to `light`. Their legacy records split A by B and B by A. A holds `dark` under B's `light`, and B holds `light` in both branches. With A visited first, cycle resolution uses A's default and selects `light` for both. The snapshot folds A again and displays `dark`. Dependents split by A still use `light`, as does `values({ at: {} })` for A itself.
- evidence: read
- severity: medium
- fix: packages/prefs/src/snapshot.ts, packages/prefs/src/store.ts
- size: function
- cause: selector cycle fallback is used for selection but bypassed for snapshot values
- confidence: sure

## Unmount can leave a shared cache retrying its initial read indefinitely
- where: packages/prefs/src/usePrefsStore.ts:68 (closeUnheldSoon)
- scenario: A synchronous storage adapter fails its first read, a mounted settings control writes a value, and the last component unmounts while the adapter continues to fail. The final flush cannot send the queued write while unread. The write queue only calls retirement after it empties, so the shared cache and its first-read retry survive indefinitely after the last holder leaves.
- evidence: read
- severity: medium
- fix: packages/prefs/src/usePrefsStore.ts
- size: function
- cause: cache retirement depends entirely on draining a queue that cannot write while unread
- confidence: sure

## The first scoped edit after a schema change can discard untouched defaults
- where: packages/prefs/src/storeWrites.ts:115 (prefWrites)
- scenario: An older schema let a user clear an unsplit preference, storing an empty marker. A newer schema makes the pref nonclearable and gives it a split default with distinct values for Light and Dark. The snapshot correctly treats the old marker as unset and shows those defaults. The first write under Light sees a cache record, unwraps it to undefined, and creates a fresh scope without Dark's default. Switching to Dark now shows the flat default even though the user only edited Light.
- evidence: read
- severity: medium
- fix: packages/prefs/src/storeWrites.ts
- size: function
- cause: the write seed treats an obsolete empty marker as a value instead of an unset record
- confidence: sure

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
