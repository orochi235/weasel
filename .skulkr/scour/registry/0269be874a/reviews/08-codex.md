## Array equality compares non-enumerable indices
- where: packages/registry/src/deepEqual.ts:35 (step)
- scenario: Set index 0 of a length-one array with Object.defineProperty and leave it non-enumerable. Compare that array with Array(1). A hidden value of 42 makes the comparison return false even though the arrays have the same length and no own enumerable keys. An inherited index likewise leaks into a hole instead of the hole reading as undefined.
- evidence: read
- severity: medium
- size: function
- cause: array indices bypass own-key comparison
- confidence: sure

## Comparing sparse arrays allocates work for every empty slot
- where: packages/registry/src/deepEqual.ts:35 (step)
- scenario: Compare two arrays each with length 100 million and a single assigned slot at the end. The comparison queues 100 million pairs before checking values and can exhaust memory despite the arrays having just one enumerable index apiece.
- evidence: read
- severity: medium
- size: function
- cause: dense scan and work queue for sparse indices
- confidence: sure

## Duplicate keyed subscriptions leave stale unsubscribe closures indefinitely
- where: packages/registry/src/emitter.ts:89 (createKeyedEmitter)
- scenario: A key has a long-lived listener. Repeatedly subscribe the same second callback twice and call only one of the returned unsubscribes. The callback is fully removed on each cycle, but the other unsubscribe is retained in held.offs and accumulates on every cycle until the entire key is cleared.
- evidence: read
- severity: medium
- size: function
- cause: cleanup tracked per subscribe call despite deduplication per listener
- confidence: sure

## A parent observer can read a held child extension as missing
- where: packages/registry/src/extensionRegistry.ts:197 (createExtensionRegistry)
- scenario: Subscribe to the parent, register a value on it, then register that same value on the child. On the parent's final release, the early parent listener reads child.get(id) before the child's settlement listener runs and sees undefined despite the outstanding child registration. If the parent instead replaces the value, calling child.register(id, newValue) in that early listener increments the old lean, which is then dropped. The new release ends up holding nothing.
- evidence: read
- severity: medium
- size: design
- cause: takeover relies on observer order
- confidence: sure

## Reentrant release during takeover rollback can resurrect a child registration
- where: packages/registry/src/extensionRegistry.ts:116 (relean)
- scenario: Register the same value on parent and child, release the parent's value, then register it again on the parent in the same tick. In a child.own listener, call the child's release when the rollback removes its own copy. untake already deleted held and relean has yet to set leans, so the release consumes itself without removing the hold. After the microtask restores the lean, removing the parent's value again brings back the already released registration.
- evidence: read
- severity: medium
- size: function
- cause: observers run between removing and restoring the hold
- confidence: sure

## Adding or releasing a lean can leave the reflected order cached incorrectly
- where: packages/registry/src/extensionRegistry.ts:226 (entries)
- scenario: Register child x, then parent y and parent x. Release the child's own x and read child.entries(), which caches [y, x]. In the same tick register the parent's x on the child. The lean preserves x's original earlier order, but no version advances, so entries() keeps [y, x] until another mutation. Starting with a cached [x, y] and releasing that lean can leave the inverse stale order.
- evidence: read
- severity: medium
- size: design
- cause: lean order changes omitted from snapshot version
- confidence: sure

## A foreign parent's re-registered id can keep its expired position
- where: packages/registry/src/extensionRegistry.ts:151 (see)
- scenario: Create a child around a parent supplied by another module. Register parent a, then child x, which records a ahead of x. Release a, wait a tick and register it again without doing any child reads in between. Reading child.entries() still puts a before x because seen never noticed its removal. The same sequence with a parent made by this module puts a after x.
- evidence: read
- severity: low
- size: design
- cause: foreign parent order sampled without tracking intervening removals
- confidence: sure

## A writable own property can throw on an otherwise valid assignment
- where: packages/registry/src/setOwn.ts:4 (setOwn)
- scenario: Call setOwn(Object.seal({ x: 1 }), 'x', 2). The existing own property is writable, but requesting configurable: true throws a TypeError instead of assigning 2 to the sealed record.
- evidence: read
- severity: low
- size: function
- cause: existing own descriptor redefined with creation flags
- confidence: sure

## An invalid computed rank defeats an existing override
- where: packages/registry/src/reflectable.ts:243 (push)
- scenario: Push an override at rank 10, then push another value with rank Number('invalid'). The new registrant is inserted above the override because every greater-than comparison with NaN is false. Rejecting or normalizing the invalid rank would preserve the existing ranked order.
- evidence: read
- severity: low
- size: line
- cause: unordered numeric rank used in stack ordering
- confidence: sure

## A shadowed-registrant warning gives incorrect release instructions
- where: packages/registry/src/reflectable.ts:145 (warn)
- scenario: Push two overrides at ranks 10 and 20, then push two different values at rank 0. The warning says the newest value goes live once the higher-ranked registrant is released, but releasing either one of the overrides alone leaves the other live.
- evidence: read
- severity: low
- size: line
- cause: warning assumes at most one higher-ranked registrant
- confidence: sure

## A numeric own key can be reported as a string in an incompatible type guard
- where: packages/registry/src/getOwn.ts:9 (hasOwnKey)
- scenario: For a table typed as { 0: string }, pass the string '0' from Object.keys into hasOwnKey. It returns true and narrows the key to numeric literal 0, though the runtime value remains a string. Passing it on to a Map keyed by 0 or using numeric addition then gives a different result than the narrowed type promises.
- evidence: read
- severity: low
- size: design
- cause: JavaScript property-key coercion ignored by predicate type
- confidence: sure

## Case-insensitive search misses uppercase German spellings
- where: packages/registry/src/match.ts:33 (foldText)
- scenario: Search for STRASSE against a label containing Straße. It misses despite the documented case-insensitive match because lowercasing yields strasse and straße respectively.
- evidence: read
- severity: medium
- size: function
- cause: lowercasing used in place of Unicode case folding
- confidence: sure

## Cleared registries retain the values from their last reflected snapshot
- where: packages/registry/src/reflectable.ts:190 (changed)
- scenario: Build entries() for a large registry, then clear it during teardown while retaining the registry for reuse. If the remaining caller uses only get or has, the registry indefinitely retains the last snapshot, including all former values and shadowed registrants. ExtensionRegistry also retains a separate merged snapshot after clear.
- evidence: read
- severity: medium
- fix: packages/registry/src/extensionRegistry.ts
- size: function
- cause: caches marked stale without dropping references to removed entries
- confidence: sure

## A parent release notifies the child twice for the same takeover
- where: packages/registry/src/extensionRegistry.ts:238 (subscribe)
- scenario: Subscribe to the child, then register the same id and value on parent and child. Release the parent's registration. Settlement writes the child's own store, which notifies the child immediately. The same parent callback then notifies again, so the subscriber observes the same value, source and version twice for one takeover.
- evidence: read
- severity: low
- size: function
- cause: parent and local notifications both dispatched for one settled state
- confidence: sure

## The mutation generator can return the original value unchanged
- where: packages/registry/src/testing/hostile.fixture.ts:85 (mutated)
- scenario: Generate a mutation of { data: null }. The generator can pick the data path and retype it to null, sending the original valid input to a property expecting inputs with a changed field.
- evidence: read
- severity: low
- size: function
- cause: replacement generated independently of the selected value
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

<!-- done: 15 findings, files read: 25 -->
