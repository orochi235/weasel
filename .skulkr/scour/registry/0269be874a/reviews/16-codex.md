## A batched announcement can replace the operation's error
- where: packages/registry/src/changeBatch.ts:25 (createChangeBatch)
- scenario: A store batches an edit, calls changed after the first write, and then throws a validation error. If its announce callback also throws while delivering the partial edit, the batch caller receives the callback error and loses the original validation error. The batch contract calls for announcing the partial change while preserving the operation's outcome.
- evidence: read
- severity: low
- fix:
- size: function
- cause: a throwing callback runs in finally during exception unwinding
- confidence: sure

## A nested parent notification can bring back a displaced child hold
- where: packages/registry/src/extensionRegistry.ts:110 (createLeans)
- scenario: Parent holds x=old. An earlier parent listener clears the parent if it sees x=new. The child then registers x=old through the parent. When the parent replaces x with new, the earlier listener clears the parent before the child's settlement listener runs. In the nested clear notification the child copies old into its own store. The hold displaced by the replacement should have ended, leaving the child with no x after clear.
- evidence: read
- severity: medium
- fix: packages/registry/src/extensionChanges.ts
- size: design
- cause: settlement sees only the latest snapshot and misses the intervening replacement
- confidence: sure

## A child subscriber can miss a snapshot change at an already announced version
- where: packages/registry/src/extensionRegistry.ts:110 (createLeans)
- scenario: The child releases its own x and registers the same x through its parent in the same tick, preserving its earlier position before y. An earlier parent listener reads child.entries() when the parent replaces x with a different value. The read caches x before y for the new parent version. Settlement deletes the obsolete lean without invalidating the cache or advancing the version. Child subscribers see that stale order, even though x should now use the parent's later position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dropping a lean during settlement can change ordering without changing the cache key
- confidence: sure

## An inherited id can sort after a later local registration
- where: packages/registry/src/extensionRegistry.ts:298 (createExtensionRegistry)
- scenario: Wrap a root registry in a forwarding ExtensionRegistry as in the foreign-parent test. Register a in the root, then create a child of the wrapper and a grandchild of that child. Register b locally on the grandchild before any entries read. The grandchild gives b an order immediately and assigns a its later order when its first entries read pulls the child's entries. The result is [b, a], although a was registered first.
- evidence: read
- severity: low
- fix:
- size: design
- cause: foreign-parent ordering is sampled lazily and loses relative registration time
- confidence: sure

## Numeric vocabulary declarations produce unreadable bag keys
- where: packages/registry/src/coverage.ts:125 (ReadKey)
- scenario: vocabulary({ 1: 'read' }) is accepted and recognizes the file key '1' at runtime. Its Bag exposes no readable key because the schema key is the numeric literal 1 and ReadKey intersects it with string. readsKey(v, '1') likewise returns true while its predicate narrows the key to never. The runtime string spelling should also be available to typed readers.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the key type drops numbers instead of mapping them to their string spellings
- confidence: sure

## A coverage sweep accepts output that still writes a field declared lost
- where: packages/registry/src/testing/sweepCoverage.ts:56 (probe)
- scenario: A writer under test receives a nondefault padding sample for a field declared lost, starts serializing that padding, and still returns the old loss warning. The probe checks that the sentence is present but never checks that the output matches the baseline. The sweep passes even though the rule and warning now describe the output incorrectly.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the lost-rule branch checks warnings only
- confidence: sure

## Files read

packages/registry/src/after.ts
packages/registry/src/appendAll.ts
packages/registry/src/changeBatch.ts
packages/registry/src/claims.ts
packages/registry/src/codePoint.ts
packages/registry/src/compositeKey.ts
packages/registry/src/coverage.ts
packages/registry/src/cssString.ts
packages/registry/src/deepEqual.ts
packages/registry/src/emitter.ts
packages/registry/src/extensionChanges.ts
packages/registry/src/extensionRegistry.ts
packages/registry/src/finiteOr.ts
packages/registry/src/freshId.ts
packages/registry/src/getOwn.ts
packages/registry/src/grade.ts
packages/registry/src/holds.ts
packages/registry/src/index.ts
packages/registry/src/isDev.ts
packages/registry/src/isFiniteNumber.ts
packages/registry/src/isPlainObject.ts
packages/registry/src/latest.ts
packages/registry/src/match.ts
packages/registry/src/mixed.ts
packages/registry/src/part.ts
packages/registry/src/pbt.fixture.ts
packages/registry/src/reflectable.ts
packages/registry/src/sameList.ts
packages/registry/src/setOwn.ts
packages/registry/src/snapshotValues.ts
packages/registry/src/testing/hostile.fixture.ts
packages/registry/src/testing/sweepCoverage.ts
packages/registry/src/valueStore.ts
packages/registry/src/warnOnce.ts
packages/registry/src/warnings.ts
packages/registry/src/xmlEscape.ts

<!-- done: 6 findings, files read: 36 -->
