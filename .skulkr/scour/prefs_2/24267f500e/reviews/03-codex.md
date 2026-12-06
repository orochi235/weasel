## The toggle binding's Checkbox example is incomplete JSX
- where: packages/prefs/src/prefBindings.ts:28 (usePrefToggle)
- scenario: Paste the documented Checkbox expression into a component → the opening tag has neither a matching closing tag nor a self-closing slash, so JSX fails to parse.
- evidence: read
- severity: low
- fix:
- size: line
- cause: incomplete example tag
- confidence: sure

## A scope that cancels the display unit's offset leaves the offset in place
- where: packages/prefs/src/scopedUnit.ts:25 (unitScopedPrefUnit)
- scenario: Use a display unit with factor 1 and offset 10 inside a scope with factor 1 and offset -10 → the composed offset is 0, so the conditional spread leaves the original offset 10 in the result, shifting every displayed and entered value by 10.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: zero composed offset preserves the spread offset
- confidence: sure

## Values sources send an unpin request for leaves that cannot be auto
- where: packages/prefs/src/sources/valuesSource.ts:48 (write)
- scenario: Configure onAutoChange and canAuto returning false for a leaf, then call write(path, AUTO) → the callback receives true even though autoAt returns undefined and setAuto would ignore the request.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: AUTO write bypasses the eligibility check
- confidence: sure

## Selection updates discard each target's sibling fields
- where: packages/prefs/src/sources/selectionSource.ts:45 (createSelectionSource)
- scenario: Use update('size', (prev, siblings) => siblings?.width ?? prev) to copy each selected object's width into its size → the adapter contract and wrapper forward only prev, so every size stays unchanged even when the targets have distinct widths.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: selection writer contract omits sibling context
- confidence: sure

## Explicit flush persists writes made after the store closed
- where: packages/prefs/src/store.ts:221 (createPrefsStore)
- scenario: Open a writable store with openPrefsSync, await close(), set a new preference and then call flush() → cache.set still queues the value and the queue's explicit send checks writable without checking closed, so the value reaches storage despite the closed-store contract.
- evidence: read
- severity: medium
- fix: packages/storage/src/records.ts, packages/storage/src/writeQueue.ts
- size: function
- cause: closed cache still accepts and sends persistence work
- confidence: sure

## Pinning an automatic no-paint value replaces it with the default paint
- where: packages/prefs/src/store.ts:184 (createPrefsStore)
- scenario: Create an auto paint leaf with a red default and auto.value set to null, then call setAuto(path, false) → the leaf turns red because the fallback treats null as missing, although null is valid no-paint and pinning should preserve it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: nullish fallback treats no-paint as absent
- confidence: sure

## Removing the last scope declaration for an enum hides values still split by it
- where: packages/prefs/src/splitCheck.ts:33 (prefSelectors)
- scenario: Persist a preference split by the mode enum, then ship a schema that keeps mode but removes the only scopes entry referring to it → the old scoped record reads as the leaf's default immediately because mode is absent from the selector map, despite the read path's promise to keep old scopes by surviving selectors readable until rewritten.
- evidence: read
- severity: medium
- fix: packages/prefs/src/snapshot.ts, packages/prefs/src/store.ts
- size: design
- cause: eligible stored selectors are indexed only from current scope declarations
- confidence: sure

## A hook can keep returning a store a consumer already closed
- where: packages/prefs/src/usePrefsStore.ts:75 (acquire)
- scenario: Two mounted components share one hook store, one calls its public close method, and another component mounts with the same options → acquire returns the closed store to the new component and its edits never persist because the cached entry is reused until all holders unmount.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shared acquisition checks presence without checking closed state
- confidence: sure

## React control bindings bypass the leaf's storage encoding
- where: packages/prefs/src/prefBindings.ts:33 (usePrefToggle, usePrefChoice)
- scenario: Bind a boolean leaf whose encoding stores "italic" for on and "normal" for off → the Checkbox receives the raw "normal" string as isSelected, and a toggle writes a boolean instead of the encoded string. An encoded enum likewise passes a stored payload as the control value and persists the option ID instead of encoding it.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: hooks pass storage values directly across the control boundary
- confidence: sure

## An automatic preference with an undefined default cannot be pinned
- where: packages/prefs/src/store.ts:184 (createPrefsStore)
- scenario: Use a clearable enum whose default is undefined and whose auto declaration is { on: true } with no value. Calling setAuto(path, false) passes undefined to set, which deletes the record and leaves the leaf auto. A reload preserves the same wrong auto state.
- evidence: read
- severity: medium
- fix: packages/prefs/src/storeWrites.ts, packages/prefs/src/stamp.ts
- size: design
- cause: absence represents both cleared pinned state and implicit auto
- confidence: sure

## Dotted object fields lose allowed infinity when persisted to JSON
- where: packages/prefs/src/storeWrites.ts:28 (encodeInfinity)
- scenario: Declare an object field at "nib.limit" that allows positive infinity and set the object value to { nib: { limit: Infinity } } → the own-key test skips the nested field, so a JSON adapter serializes it as null. Reopening repairs that null to the field default instead of restoring infinity.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: encoder treats a dotted field path as a literal key
- confidence: sure

## Closing a shared hook store twice can overwrite its detached values
- where: packages/prefs/src/usePrefsStore.ts:42 (lent)
- scenario: Close one hook store while a different-schema peer remains mounted, then locally edit the closed store and unmount its component → cleanup closes the same store again and creates a fresh detached cache from the live peer cache. Cached reads can still show the detached edit until the next write invalidates them, after which that edit disappears.
- evidence: read
- severity: medium
- fix: packages/prefs/src/store.ts
- size: function
- cause: repeated close replaces the detached cache from its original source
- confidence: sure

## Stored order cannot move numeric child keys
- where: packages/prefs/src/order.ts:48 (orderPrefGroup)
- scenario: Reorder schema children keyed "1" and "2" with stored order ["2", "1"] → the returned children object still enumerates "1" before "2", because JavaScript enumerates integer index keys numerically regardless of insertion order.
- evidence: read
- severity: low
- fix:
- size: design
- cause: child order is represented only by object insertion order
- confidence: sure

## Naming one selector can accidentally animate another selector's weights
- where: packages/prefs/src/weightAxes.ts:22 (createWeightAxes)
- scenario: Declare weights for selectors "theme" and "theme.layout" and give the former an option "layout.compact" → an animation for "theme.layout" also selects the former's axis because the animator interprets every dot as a path separator when this adapter supplies only names. It should reach only the axes for the requested selector.
- evidence: read
- severity: low
- fix:
- size: function
- cause: axis names discard the boundary between selector and option
- confidence: sure

## A rejected schema leaves the opened storage subscription behind
- where: packages/prefs/src/open.ts:38 (openPrefs, openPrefsSync)
- scenario: Open a schema generated with a top-level "$version" key using a subscribing storage adapter → prefLeaves throws for the reserved key after the cache and version watch are installed. The caller receives an error without a store to close, and the adapter retains the orphaned listener. The synchronous opener has the same sequence.
- evidence: read
- severity: medium
- fix: packages/prefs/src/usePrefsStore.ts
- size: function
- cause: store construction failure bypasses cache cleanup
- confidence: sure

## A removed nested selector can make valid new writes unreadable
- where: packages/prefs/src/storeWrites.ts:107 (prefWrites)
- scenario: Keep the outer selector mode but remove density, which an older record used in the light branch. Write a new value for dark → writeDeclared preserves the obsolete light branch, then repairScope rejects the entire stored record due to density, so dark still reads the default instead of the value just written.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: writes retain incompatible branches of the raw stored scope
- confidence: sure

## Proposed option values bypass store repair when used as fallbacks
- where: packages/prefs/src/snapshot.ts:68 (resolveHeld)
- scenario: Narrow the maximum of a numeric preference to 10 while its closed scope still proposes 20 for dark. With no explicit dark override stored, the store returns 20. Storing 20 explicitly for dark returns 10, because repairScope repairs stored members but weighScope takes a missing member's proposal directly from the raw schema.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/scope.ts
- size: function
- cause: implicit option values bypass member repair
- confidence: sure

## Adjacent partners form a paired row without their declaring leaf
- where: packages/prefs/src/pair.ts:27 (pairRuns)
- scenario: A declares a pair with B and C, and the rendered order is A, a separator, B, C → B and C draw together under A's label even though neither is in A's run. The documented adjacency rule leaves both on their own rows in this arrangement.
- evidence: read
- severity: low
- fix:
- size: function
- cause: grouping tests the shared pair key without requiring its declaring leaf in the run
- confidence: sure

## The prefs stylesheet drops the Vite project's custom resolution conditions
- where: packages/prefs/src/vite.ts:42 (weaselPrefsCss)
- scenario: Configure resolve.conditions with a product-specific condition, and have the schema import defaults from a package whose exports select a different set under that condition → the app resolves the product branch while the plugin's separate runner receives only the aliases and can emit defaults from the fallback branch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: runner receives a partial resolve configuration
- confidence: likely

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

<!-- done: 19 findings, files read: 22 -->
