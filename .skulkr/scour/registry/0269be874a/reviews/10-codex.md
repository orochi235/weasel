## Sparse array equality allocates work for every empty slot
- where: packages/registry/src/deepEqual.ts:35 (step)
- scenario: Compare two sparse arrays of length 100 million holding only a final item. The comparison queues 100 million pairs before checking even one value, causing a long stall or exhausting memory. The lengths and populated indices suffice to compare them with holes treated as undefined.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dense work list for sparse indices
- confidence: sure

## A sparse array hole reads values inherited from its realm
- where: packages/registry/src/deepEqual.ts:35 (step)
- scenario: Compare a one-slot sparse array from an iframe whose Array.prototype[0] is 9 with a local [undefined]. The inherited 9 makes the arrays compare unequal even though a hole is supposed to read as undefined. An inherited indexed getter could also throw during the comparison.
- evidence: read
- severity: low
- fix:
- size: line
- cause: indexed lookup traverses the prototype
- confidence: sure

## Duplicate keyed subscriptions accumulate cleanup callbacks after the listener is gone
- where: packages/registry/src/emitter.ts:89 (createKeyedEmitter)
- scenario: Keep one subscriber under a key. Repeatedly subscribe a second callback twice, then use just one unsubscribe to remove that callback from the listener set. Each cycle leaves another obsolete off closure in the key's set for as long as the first subscriber stays, even though size stays at one.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cleanup tracked per call while listener removal is deduplicated
- confidence: sure

## A child can lose a release during the handoff back to its parent
- where: packages/registry/src/extensionRegistry.ts:116 (relean)
- scenario: Register x in a parent and hold the same value in a child. Release and re-register the parent value in one tick. When a child.own subscriber sees the takeover copy disappear, have it call the child's release. untake has already deleted the holding and relean has yet to reinsert it, so the release becomes permanently inert. The next parent release makes the child take over x again even though its last release ran.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: synchronous notifications expose a holding between its two stores
- confidence: sure

## Clearing a parent exposes a partly restored child to subscribers
- where: packages/registry/src/extensionRegistry.ts:105 (settle)
- scenario: A child holds x and y through its parent and has a subscriber. On parent.clear(), the first takeover writes x and immediately notifies the child. At that point child.get('y') is undefined and child.entries() omits y, even though the child still holds y and will restore it on the next iteration. Subscribers should see both held ids throughout the clear.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: each takeover publishes before the other holds are settled
- confidence: sure

## Re-registering through a parent leaves the cached entry order stale
- where: packages/registry/src/extensionRegistry.ts:261 (createExtensionRegistry.register)
- scenario: Register x and then y in a child, and then register x with the same value in its parent. Release the child's x and read entries(), getting [y, x] in the parent's order for x. Re-register x in the child within the same tick. The lean recovers x's original position, but entries() keeps returning the cached [y, x] until an unrelated version change. Without the intervening read it correctly returns [x, y].
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lean changes the sort order without changing the cache version
- confidence: sure

## A wrapped parent loses the new position of an id removed and re-added between reads
- where: packages/registry/src/extensionRegistry.ts:151 (see)
- scenario: Wrap a parent in an ExtensionRegistry facade and register a then b. Read the child's entries, release a, wait a tick, and re-register a before the next child read. Parent entries now list [b, a], but the child still reports [a, b] because both ids remained in the child's last sampled set.
- evidence: read
- severity: low
- fix:
- size: design
- cause: sample-based tracking cannot see a drop followed by a re-add
- confidence: sure

## German all-caps spelling misses a case-insensitive search
- where: packages/registry/src/match.ts:34 (foldText)
- scenario: Search for STRASSE in an entry labeled Straße. The query folds to strasse and the entry to straße, so the finder misses the standard German uppercase spelling with SS despite promising case-insensitive matching.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lowercase conversion lacks full case folding
- confidence: sure

## A NaN rank can hide a higher-ranked registration
- where: packages/registry/src/reflectable.ts:243 (createReflectable.push)
- scenario: Push a rank-10 override, then pass NaN as the rank of another registration, for example from a failed numeric parse. The NaN registration goes live because 10 > NaN is false. Pushing a normal rank-0 registration then places it above both, because the scan stops at NaN. Invalid ranks should be rejected or normalized before they enter the ordered stack.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unordered numeric rank accepted into ordered stack
- confidence: sure

## Formatting a clash can prevent a valid registration
- where: packages/registry/src/reflectable.ts:144 (createClashWarnings.warn)
- scenario: Use an Object.create(null) object as a key in a reflectable and push two distinct values at the default rank. In development, String(key) throws on the clash, preventing the second value from registering. The same key works in production, and the warning should leave the stack behavior intact.
- evidence: read
- severity: low
- fix:
- size: function
- cause: diagnostics assume every generic key can be converted to a string
- confidence: sure

## A reflection retains a removed snapshot until someone reads it again
- where: packages/registry/src/reflectable.ts:190 (changed)
- scenario: Read entries() of a long-lived store containing many values, discard the returned array, and clear the store on document teardown. If nothing reads entries() again, snapshot still strongly retains all the removed keys, live values and shadowed values. The store should drop its reference when a write invalidates the snapshot.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: revision invalidation leaves the stale snapshot referenced
- confidence: sure

## Setting a writable own property can throw
- where: packages/registry/src/setOwn.ts:4 (setOwn)
- scenario: Seal a record with an existing writable property x, then call setOwn(record, 'x', 2). Plain assignment to x is legal and updates the own property. setOwn throws because its descriptor attempts to make x configurable again.
- evidence: read
- severity: low
- fix:
- size: function
- cause: updates redefine property attributes
- confidence: sure

## A dictionary prototype can make inherited objects look plain
- where: packages/registry/src/isPlainObject.ts:7 (isPlainPrototype)
- scenario: Use a null-prototype dictionary containing ordinary data entries named hasOwnProperty and isPrototypeOf as a prototype. Objects inheriting from that dictionary are classified as plain, so deepEqual can compare a pair of distinct inheriting objects as equal even when their inherited defaults differ. The prototype test should reject these dictionaries.
- evidence: read
- severity: low
- fix:
- size: function
- cause: foreign prototype heuristic checks key presence alone
- confidence: sure

## Reentrant construction can return two parts for one owner
- where: packages/registry/src/part.ts:16 (createPart)
- scenario: A part factory synchronously publishes an initialization event, and a listener calls the same part reader for the same owner. If the event is emitted only once, the inner call constructs and caches a part and the outer call overwrites it with another. The listener holds a different part from all subsequent readers despite the one-part-per-owner contract.
- evidence: read
- severity: low
- fix:
- size: function
- cause: no in-progress state during factory execution
- confidence: sure

## Files read

packages/registry/src/after.ts
packages/registry/src/codePoint.ts
packages/registry/src/compositeKey.ts
packages/registry/src/deepEqual.ts
packages/registry/src/emitter.ts
packages/registry/src/extensionRegistry.ts
packages/registry/src/freshId.ts
packages/registry/src/getOwn.ts
packages/registry/src/grade.ts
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
packages/registry/src/testing/hostile.fixture.ts
packages/registry/src/valueStore.ts
packages/registry/src/warnOnce.ts
packages/registry/src/xmlEscape.ts

<!-- done: 14 findings, files read: 25 -->
