## A failed prefs open can leave the record cache subscribed
- where: packages/prefs/src/open.ts:36 (openPrefs), packages/prefs/src/open.ts:57 (openPrefsCacheSync)
- scenario: A custom storage adapter returns an older record that cannot be structured-cloned, such as a custom pref value containing a function. Migration throws while cloning it, before its migration callback's catch block. Both open paths have already installed the version watch and neither releases it or closes the cache when the open fails.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cache ownership is abandoned on an exception during open
- confidence: sure

## Reordering numeric group keys leaves them in numeric order
- where: packages/prefs/src/order.ts:48 (orderPrefGroup)
- scenario: A group has child keys `'1'` and `'2'`, and its stored order is `['2', '1']`. The function inserts them in the requested order, but consumers enumerating the returned children still get `['1', '2']` because ordinary object enumeration sorts integer keys.
- evidence: read
- severity: low
- fix:
- size: design
- cause: requested ordering is represented by object property insertion order
- confidence: sure

## Scoped unit composition retains an offset that cancels out
- where: packages/prefs/src/scopedUnit.ts:25 (unitScopedPrefUnit)
- scenario: The display unit has offset 10 in its local base and the scope has factor 1 and offset -10. The combined offset is zero, so the conditional spread adds nothing and the returned unit retains the original offset 10 from `own`. Both display and input conversion are shifted.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: spreading the old offset before conditionally omitting the new offset
- confidence: sure

## Writing AUTO bypasses the values source's auto eligibility check
- where: packages/prefs/src/sources/valuesSource.ts:49 (createValuesSource)
- scenario: A source supplies `onAutoChange` and denies auto for a path with `canAuto`. Calling `source.write(path, AUTO)` still calls `onAutoChange(path, true)` and can unpin the value in the owner. The same source reports no auto support at that path and ignores `setAuto(path, true)`.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: AUTO sentinel bypasses autoAt
- confidence: sure

## Toggle and choice bindings bypass leaf encodings
- where: packages/prefs/src/prefBindings.ts:23 (useLeaf), packages/prefs/src/prefBindings.ts:34 (usePrefToggle), packages/prefs/src/prefBindings.ts:48 (usePrefChoice)
- scenario: Bind a boolean with an encoding that reads `'italic'` as on and writes `'italic'` when turned on. The hook returns the stored string as `isSelected` and writes the literal boolean back. The store deliberately passes encoded data through, so a schema-driven reader using the encoding subsequently shows the wrong state. Encoded choices likewise pass stored data to the control instead of an option key, then persist the key instead of its encoded value.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bindings equate stored data with control values
- confidence: sure

## Auto toggles can pass undefined to a controlled checkbox
- where: packages/prefs/src/prefBindings.ts:33 (usePrefToggle)
- scenario: Bind a boolean leaf with `auto: { on: true }` and no `auto.value`. The store starts the leaf auto and returns undefined, which the type assertion leaves unchanged. The advertised boolean `isSelected` prop becomes undefined until the first write. The same issue affects choice props for an auto choice without an auto value.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: control bindings assume all store reads have the declared pinned value type
- confidence: sure

## Turning Auto off leaves an auto-starting clearable leaf in Auto
- where: packages/prefs/src/store.ts:184 (createPrefsStore)
- scenario: An enum has `clearable: true`, an undefined default, and `auto: { on: true }` with no auto value. On a fresh store, `setAuto(path, false)` calls `set(path, undefined)`, which deletes the record. No record is precisely the representation for Auto on this leaf, so it stays auto and cannot be pinned empty.
- evidence: read
- severity: medium
- fix: packages/prefs/src/storeWrites.ts, packages/prefs/src/snapshot.ts, packages/prefs/src/stamp.ts
- size: design
- cause: an absent record represents both an empty pin and the schema's auto state
- confidence: sure

## Flushing a closed prefs store can persist its session-only writes
- where: packages/prefs/src/store.ts:221 (createPrefsStore)
- scenario: Open a store directly, await `close()`, call `set`, then call `flush()`. The closed cache still adds the write to its queue, and queue flush checks the cache's writable flag, which does not include closed. The post-close value reaches storage despite the store's session-only write contract.
- evidence: read
- severity: medium
- fix: packages/storage/src/records.ts, packages/storage/src/writeQueue.ts
- size: function
- cause: explicit flush reaches a writable queue after store teardown
- confidence: sure

## A selection update drops the target's sibling fields
- where: packages/prefs/src/sources/selectionSource.ts:45 (createSelectionSource)
- scenario: A caller edits a field across targets using `source.update(path, (prev, siblings) => siblings?.width ?? prev)`. Each selected object's width should inform its own update. The write callback supplies only `prev` and the wrapper discards every sibling argument, so the update cannot derive the new value per target.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/panelSource.ts
- size: design
- cause: selection write adapter narrows the updater signature
- confidence: sure

## Changing the last use of a selector discards readable legacy preferences
- where: packages/prefs/src/snapshot.ts:57 (readStored), packages/prefs/src/splitCheck.ts:36 (prefSelectors)
- scenario: A release stores gap per mode. The next release changes gap to be per density, keeps the mode enum, and has no other pref scoped by mode. A stored dark-mode gap of 12 should keep reading as 12 until the first write rebuilds it. The new store rejects the old scope and immediately reads the default because no current scope mentions mode.
- evidence: read
- severity: medium
- fix: packages/prefs/src/store.ts
- size: design
- cause: legacy selector eligibility depends on current declarations
- confidence: sure

## Pinning Auto loses a valid no-paint value
- where: packages/prefs/src/store.ts:184 (createPrefsStore)
- scenario: A paint pref has a red default and auto set to start on with value null, meaning no paint. Turning Auto off writes red instead of pinning no paint.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: nullish coalescing conflates no paint with no computed value
- confidence: sure

## Reopening a hook store before its prior close drains can read old values
- where: packages/prefs/src/usePrefsStore.ts:69 (closeUnheldSoon)
- scenario: A supported adapter implements synchronous listing and asynchronous writes. Unmount the last holder after an edit, then mount again after the cleanup microtask starts the close but before the write lands. The new store lists the old data and keeps it after the write lands if the adapter omits self-notifications.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: shared cache is removed before its writes settle
- confidence: sure

## Dotted weight options can make a selector animation reach another selector
- where: packages/prefs/src/weightAxes.ts:22 (createWeightAxes)
- scenario: Build axes for `{ mode: ['grid.compact'], 'mode.grid': ['roomy'] }`. Targeting the `mode.grid` selector matches both `mode.grid.roomy` and `mode.grid.compact` by prefix, so it changes a weight under `mode` too. The axes omit path boundaries even though the animator accepts them.
- evidence: read
- severity: low
- fix:
- size: function
- cause: concatenated names lose selector and option boundaries
- confidence: sure

## A dependency edit during CSS generation can leave the virtual stylesheet stale
- where: packages/prefs/src/vite.ts:73 (weaselPrefsCss load), packages/prefs/src/vite.ts:79 (weaselPrefsCss watchChange)
- scenario: During a rebuild, a newly imported file under the Vite root is read early, then changes again while a later schema loads. The watch callback sees only the dependencies of the previous successful build and ignores the edit, so the pending sheet completes with the earlier value and stays cached.
- evidence: read
- severity: low
- fix:
- size: function
- cause: invalidation only considers dependencies from a completed build
- confidence: likely

## Resetting overlapping paths can write the same preference twice
- where: packages/prefs/src/sources/policy.ts:17 (sourceResetPlan)
- scenario: A caller resets `['view', 'view.grid']` while grid differs from its default. Both plans contain grid because they are made before either write. The values source then calls the owner's setter or reset callback twice for the same leaf.
- evidence: read
- severity: low
- fix:
- size: function
- cause: concatenating per-path plans without deduplicating leaves
- confidence: sure

## Files read

packages/prefs/src/open.ts
packages/prefs/src/order.ts
packages/prefs/src/pair.ts
packages/prefs/src/prefBindings.ts
packages/prefs/src/react.ts
packages/prefs/src/scopedUnit.ts
packages/prefs/src/snapshot.ts
packages/prefs/src/sources/policy.ts
packages/prefs/src/sources/prefsSource.ts
packages/prefs/src/sources/selectionSource.ts
packages/prefs/src/sources/valuesSource.ts
packages/prefs/src/splitCheck.ts
packages/prefs/src/stamp.ts
packages/prefs/src/store.ts
packages/prefs/src/storeWrites.ts
packages/prefs/src/tabRuns.ts
packages/prefs/src/tags.ts
packages/prefs/src/testing/editAssetSet.ts
packages/prefs/src/type.ts
packages/prefs/src/usePrefsStore.ts
packages/prefs/src/vite.ts
packages/prefs/src/weightAxes.ts

<!-- done: 15 findings, files read: 22 -->
