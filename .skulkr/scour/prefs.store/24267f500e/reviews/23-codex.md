## Selection reset compares against a different value from the one it writes
- where: packages/prefs/src/sources/selectionSource.ts:52 (createSelectionSource)
- scenario: A property panel edits an encoded dash-style enum whose stored default is "solid" and whose decoder displays solid when the field is absent. The selected node already has no dash field. The panel's nodeLeafValue returns undefined for the absent property, so isAtReset compares undefined with "solid" and offers a reset. The reset writes undefined, leaving the same node eligible for reset. A node explicitly holding "solid" has the inverse problem: it is skipped even though the reset would remove the field.
- evidence: read
- severity: medium
- fix: packages/prefs/src/autoReset.ts
- size: function
- cause: reset predicate compares the projected value with the schema default instead of the stored reset value
- confidence: sure

## A retired React store can leave a stopped cache registered for future mounts
- where: packages/prefs/src/usePrefsStore.ts:68 (closeUnheldSoon)
- scenario: The last holder unmounts after a write fails and is queued for retry. The cleanup flush fails again and leaves the entry waiting for onWritesDrained. Before the next retry, a newer app tab publishes a higher schema version. The version watch calls stopWriting, which discards the pending write and cancels retrying without calling onWritesDrained. The prefix still points to the detached, permanently read-only cache even though it has no holders or writes to send. A later mount reuses that cache and can miss storage changes made after it stopped.
- evidence: read
- severity: medium
- fix: packages/storage/src/writeQueue.ts
- size: function
- cause: discarding the last queued write does not notify cache retirement
- confidence: sure

## Empty weights can make a legacy cyclic selector disagree with the selection it controls
- where: packages/prefs/src/store.ts:305 (readValue)
- scenario: Use the two legacy scoped selectors from store.scopeRead.test.ts, with a defaulting to light, a reading dark for both of b's options, and b reading dark when a is light. Snapshot cycle resolution settles a on light and b on dark, so get('a') returns light and the leaves split by a use light. get('a', { weights: {} }) folds a again under b's resolved dark option and returns dark, even though no selector weights were overridden.
- evidence: read
- severity: low
- size: function
- cause: weighted fast path refolds a selector without checking for a weight override of its dependencies
- confidence: sure

## A nested closed-scope proposal reads as the scalar default until it is edited
- where: packages/prefs/src/repairedOverrides.ts:15 (repaired)
- scenario: Use the number schema in store.scopeSpec.test.ts with the closed mode override dark proposing a density scope of compact 2 and roomy 8. Before a value is stored, reading dark/roomy should give 8. The lookup hands the entire density scope to the number validator, which replaces it with the leaf default. Writing dark/compact then materializes the raw nested proposal via writeDeclared, so dark/roomy starts reading 8 even though only compact was edited.
- evidence: read
- severity: medium
- fix: packages/prefs/src/snapshot.ts
- size: function
- cause: proposal repair treats a scope as a scalar member
- confidence: sure

## An unreadable scoped record keeps an auto-by-default leaf pinned
- where: packages/prefs/src/snapshot.ts:158 (createSnapshots)
- scenario: A setting starts Auto at 40, has pinned default 10, and once had a per-theme scope. After a user pins a theme-specific value, an app update removes the theme selector. The old scope is now unreadable and the store's documented fallback is to read as nothing stored. Instead the snapshot shows the pinned default 10 and reports isAuto false and isSet true. The same schema with that record absent shows 40 with Auto on.
- evidence: read
- severity: medium
- fix: packages/prefs/src/storeWrites.ts
- size: function
- cause: failed scope repair falls back only for the held value and skips unset and Auto classification
- confidence: sure

## A synchronous storage callback can reenter store close and run teardown twice
- where: packages/prefs/src/store.ts:285 (createPrefsStore)
- scenario: A host closes a store with a queued edit. Its storage adapter synchronously publishes a change to a host listener during set, and the listener also calls store.close. The outer call has marked closed but has not assigned closing. The inner call detaches again and invokes onClose, then the outer call invokes onClose a second time. The cache's own close guard handles this call order, but the store returns two close promises and repeats the owner cleanup.
- evidence: read
- severity: low
- size: function
- cause: close promise assigned after calling adapter-facing teardown
- confidence: sure

## Scope checks miss a default that splits twice by the same selector
- where: packages/prefs/src/splitCheck.ts:104 (checkPrefScopes)
- scenario: A schema declares one mode axis for gap and supplies a defaultScope split by mode whose dark branch accidentally also splits by mode. The set of stored selector names contains only mode, so the checker reports no problem. repairScope rejects the whole default, so gap silently reads its scalar default in every mode and loses the valid light branch as well.
- evidence: read
- severity: low
- size: function
- cause: default validation discards selector occurrence and branch information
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

<!-- done: 7 findings, files read: 24 -->
