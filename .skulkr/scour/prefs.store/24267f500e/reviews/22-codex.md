## Weighting a legacy selector's dependency changes the selector's read but leaves its dependents on the old option
- where: packages/prefs/src/store.ts:308 (readValue)
- scenario: Use the supported legacy scope in store.scopeRead.test.ts, where mode=dark gives style=bold and pad=2, while mode=light gives style=plain and pad=1. With weights={mode:{light:1}}, get('style', {weights}) returns plain, but get('pad', {weights}) still returns 2. The one-hot read should follow plain to pad=1, as reading both with at={mode:'light'} does.
- evidence: read
- severity: medium
- fix: packages/prefs/src/snapshot.ts
- size: design
- cause: weighted selector reads and dependent weights use separate resolutions
- confidence: sure

## A version refusal after unmount can leave a stopped cache registered for the next mount
- where: packages/prefs/src/usePrefsStore.ts:71 (closeUnheldSoon)
- scenario: Unmount the last holder while a failed write remains queued for retry. After the unmount flush attempt and its drain check finish, another tab announces a newer version. watchPrefsVersion calls stopWriting, which discards the queue and removes the storage listener. The discard issues no drain notification, so the shared entry stays registered with no holders or pending work. If the backing records are later replaced with compatible records, remounting still reuses the stopped cache and cannot persist.
- evidence: read
- severity: medium
- fix: packages/storage/src/writeQueue.ts
- size: function
- cause: queue discard bypasses cache retirement notification
- confidence: sure

## Group reset resolves an alias against a different schema than the form uses to display it
- where: packages/prefs/src/sources/policy.ts:26 (sourceResetPlan)
- scenario: In a PrefsForm with an overlay, put an alias to size in a resettable group and also declare a local size leaf outside that group. Give local size default 4 and overlay size default 8. The alias displays the overlay target through createAliasTargets, but resetting its group resolves the alias through the local leaf. At size 6 the plan writes 4 where the alias's target calls for 8. If the overlay has no size, the same lookup can reset a local leaf through an alias that has no visible target.
- evidence: read
- severity: medium
- size: function
- cause: reset alias lookup prefers a local concrete leaf
- confidence: sure

## Generated CSS can use a package's server export while the app uses its browser export
- where: packages/prefs/src/vite.ts:89 (customConditions), packages/prefs/src/vite.ts:120 (buildSheet)
- scenario: A prefs schema imports a defaults package that exposes different values through browser and default export conditions. The normal Vite client resolves browser. The stylesheet runner filters browser out of the client's conditions and imports the schema under its inline Node environment, so the generated variables can contain different defaults from the app.
- evidence: read
- severity: medium
- size: function
- cause: client export conditions stripped from stylesheet evaluation
- confidence: likely

## Pinning Auto can change a scoped empty value after reopening JSON storage
- where: packages/prefs/src/storeWrites.ts:146 (prefWrites.pin)
- scenario: Set up a clearable number with Auto holding a light/dark scope whose shared value is 8 and whose light member is null, a clearable value repaired to undefined by repairPrefValue. In light mode, turning Auto off leaves the in-memory read empty because the pinned scope has an own light key with value undefined. JSON storage drops that key, so reopening shows 8 for light. Pinning should persist the same empty value that the store showed when pinned.
- evidence: read
- severity: medium
- size: function
- cause: pin serializes repaired undefined scope members as ordinary object properties
- confidence: sure

## Clearing a scoped choice through its binding can select the fallback instead of deselecting
- where: packages/prefs/src/prefBindings.ts:90 (usePrefChoice)
- scenario: Bind a clearable number with choices 4 and 8 and a light/dark scope shared at 4, with light overridden to 8. Deselect 8 in light mode. The binding writes undefined, which removes the light member, and the control comes back selected at 4. The binding promises a null value and no selection after clearing a clearable choice.
- evidence: read
- severity: medium
- fix: packages/prefs/src/storeWrites.ts, packages/prefs/src/store.ts
- size: design
- cause: deselection mapped to removal of a scope override
- confidence: sure

## Editing one scoped option before the first storage read can erase the other options
- where: packages/prefs/src/storeWrites.ts:133 (prefWrites.set)
- scenario: Backing storage has separate light and dark values for gap. Its initial read fails, and the user changes only the light gap before a retry succeeds. set builds a replacement gap record from the unread cache's default and queues it. The late read ignores the whole backing record for a queued key, so the successful write also replaces the untouched dark gap with its default. A one-option edit should preserve the other saved option.
- evidence: read
- severity: medium
- fix: packages/prefs/src/store.ts, packages/storage/src/records.ts
- size: design
- cause: a scoped edit queues a full record built without the persisted base
- confidence: sure

## A split default that repeats a selector is discarded without a schema warning
- where: packages/prefs/src/splitCheck.ts:104 (checkPrefScopes)
- scenario: A gap declares a mode axis, and its defaultScope contains mode again under its light branch, for example after wrapping a previous mode default in a new mode branch during a schema edit. prefStoredSelectors deduplicates the paths, so checkPrefScopes reports no problem. repairScope refuses the entire default, and even the valid dark branch reads the plain default. The schema check should flag the repeated axis on the branch.
- evidence: read
- severity: low
- size: function
- cause: default-scope validation checks distinct selector names and loses their branch depth
- confidence: sure

## A nested proposed scope reads as the plain default until its first write
- where: packages/prefs/src/repairedOverrides.ts:15 (repaired)
- scenario: Read the size schema in store.scopeSpec.test.ts before the first write. Its dark proposal is split by density, with compact=2 and roomy=8. The proposal repair gives the entire density scope to the number validator, which returns the plain default 1. Both densities initially read 1. The existing test writes compact=3 before reading, so it only checks the already materialized scope and sees the retained roomy=8.
- evidence: read
- severity: medium
- fix: packages/prefs/src/snapshot.ts
- size: function
- cause: proposed scope repaired as a single leaf value
- confidence: sure

## An encoded toggle cannot persist off when its encoder omits the value and its default is on
- where: packages/prefs/src/prefBindings.ts:71 (usePrefToggle)
- scenario: Bind a default-on boolean whose encoding.read returns true for true and false for missing, and whose encoding.write returns true for on and undefined for off. Omitting the stored field is explicitly supported by PrefBooleanEncoding.write. Clicking off passes undefined to the store; the non-clearable boolean loses its record and immediately falls back to true. The setting should stay off across a reload or the binding should refuse the incompatible encoding.
- evidence: read
- severity: medium
- fix: packages/prefs/src/storeWrites.ts, packages/prefs/src/leafRecord.ts
- size: design
- cause: encoded absence is treated as a reset to the schema default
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

<!-- done: 10 findings, files read: 24 -->
