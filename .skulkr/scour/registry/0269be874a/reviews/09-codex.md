## deepEqual reads hidden array indices and expands every hole
- where: packages/registry/src/deepEqual.ts:35 (step)
- scenario: Compare two length-one sparse arrays from different realms, where one realm has Array.prototype[0] set → the arrays compare unequal even though both have the same length and no own enumerable keys. A nonenumerable own index also changes the comparison. Comparing two sparse arrays of length 100 million queues 100 million pairs before comparing any, even though there are no elements to compare.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: direct index reads bypass own enumerable key comparison
- confidence: sure

## Duplicate keyed subscriptions leave stale unsubscribe closures behind
- where: packages/registry/src/emitter.ts:89 (createKeyedEmitter)
- scenario: Keep a permanent listener on a key. In each mount/unmount cycle, subscribe the same second callback twice, then call one release and discard the other. The second callback is removed as documented for a deduplicated listener, but its unused unsubscribe stays in offs. The live key retains another closure on each cycle even though its listener count returns to one.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: teardown tracks subscribe calls separately from live listeners
- confidence: sure

## A parent clear makes held child IDs temporarily disappear from change notifications
- where: packages/registry/src/extensionRegistry.ts:101 (createLeans.settle)
- scenario: The parent registers x and y and the child holds both through the parent. Subscribe to the child and call parent.clear(). The first takeover writes x and synchronously notifies from the child store before y is taken over. The subscriber sees y missing even though the child still holds it and should report both IDs throughout the takeover.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: synchronous notification between takeover writes
- confidence: sure

## Releasing a child hold during handback can leave it permanently registered
- where: packages/registry/src/extensionRegistry.ts:116 (createLeans.relean)
- scenario: A child holds x through its parent. The parent releases and re-registers x with the same value in one tick. A child subscriber releases its hold when the microtask removes the own copy. That notification runs after held.delete and before leans.set, so the release marks itself used without decrementing the count. When the parent later releases x, the child takes over a registration whose only release has already run.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: holding is temporarily absent from both ownership maps during notification
- confidence: sure

## A parent subscriber can read a missing child ID before the child's takeover runs
- where: packages/registry/src/extensionRegistry.ts:197 (createExtensionRegistry.get)
- scenario: A host subscribes to the parent and reads child.get('x') in its listener. Later it registers the same x in both registries. On releasing the parent registration, the older parent listener runs before the child's takeover listener and reads undefined even though the child still owns a live hold. The child's has and entries likewise can report x absent at this point.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: child lookup depends on notification order to settle inherited holds
- confidence: sure

## Cleared reflectable stores retain the last enumerated values
- where: packages/registry/src/reflectable.ts:190 (createReflectable.changed)
- scenario: A long-lived store reflects all registered values for a diagnostic panel, the panel is closed, and the store is later cleared. The store keeps the old snapshot and every value it references until someone calls entries again, even if subsequent consumers only use get and has. Extension registries also retain their last combined entries snapshot.
- evidence: read
- severity: medium
- fix: packages/registry/src/extensionRegistry.ts
- size: design
- cause: versioning invalidates stale snapshots without releasing their references
- confidence: sure

## NaN rank can promote a fallback over higher-ranked registrations
- where: packages/registry/src/reflectable.ts:243 (createReflectable.push)
- scenario: Push a rank-10 override, then push another registrant with a rank computed from an invalid numeric setting, such as Number('auto'). Comparisons with NaN are false, so the second registrant goes live above rank 10. A subsequent rank-0 push also passes NaN and goes above rank 10. Invalid ranks need rejection or normalization to preserve the documented ordering.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unordered numeric rank is stored and used as a sorting boundary
- confidence: sure

## Case-insensitive search misses the uppercase spelling of Straße
- where: packages/registry/src/match.ts:34 (foldText)
- scenario: Search for STRASSE in a palette with a German label Straße → the query becomes strasse while the label remains straße, and the label is omitted. The same mismatch applies to tags searched through matchQuery.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lowercasing omits case folds that expand a letter
- confidence: sure

## setOwn throws when updating an existing writable property on a sealed record
- where: packages/registry/src/setOwn.ts:4 (setOwn)
- scenario: Call setOwn(Object.seal({ count: 1 }), 'count', 2) → defineProperty throws because it tries to make count configurable. The property is already own and writable, so the documented assignment would update its value.
- evidence: read
- severity: low
- fix:
- size: function
- cause: updating a value also overwrites its property attributes
- confidence: sure

## escapeText documents a carriage-return change that its output prevents
- where: packages/registry/src/xmlEscape.ts:33 (escapeText)
- scenario: Serialize "a\rb" with escapeText and parse it as XML text → the emitted character reference &#13; preserves the carriage return, while the function comment says it is read back as a newline.
- evidence: read
- severity: low
- fix:
- size: line
- cause: comment describes literal XML line ending normalization while output uses a character reference
- confidence: sure

## An earlier release can erase a later release's reserved order
- where: packages/registry/src/extensionRegistry.ts:213 (createRelease)
- scenario: In a child registry, register x then y. Release x, immediately re-register x, queue a microtask to register x again, then release the second registration. The first release's cleanup sees x absent and deletes since before the queued registration, even though the second release's own cleanup has not run yet. The child now reports y before x while child.own still reports x before y.
- evidence: read
- severity: low
- fix:
- size: function
- cause: delayed cleanup checks whether an ID is live without checking which release reserved its place
- confidence: sure

## hasOwnKey can narrow a string to a numeric key at runtime
- where: packages/registry/src/getOwn.ts:9 (hasOwnKey)
- scenario: A caller with a key typed string | number checks it against a lookup table inferred from { 0: 'zero' }. When the key came from Object.keys and is the string '0', hasOwnKey returns true and TypeScript narrows it to the number literal 0. Code using the narrowing to call key.toFixed() throws because the key is still a string.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the type predicate ignores property-key coercion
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

<!-- done: 12 findings, files read: 25 -->
