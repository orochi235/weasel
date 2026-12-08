## Deep equality ignores the presence and enumerability of array indices
- where: packages/registry/src/deepEqual.ts:35 (step)
- scenario: Compare Array(1) with [undefined] using default options. Both index reads yield undefined so the result is true, although only the latter has an own enumerable index. Likewise a non-enumerable numeric property is read as data and can make two arrays with identical enumerable keys compare unequal.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: array indices bypass own enumerable key comparison
- confidence: sure

## Comparing sparse arrays scales with their length even when they contain no entries
- where: packages/registry/src/deepEqual.ts:35 (step)
- scenario: Compare two distinct arrays constructed with Array(2 ** 32 - 1). Neither contains an enumerable key, but comparison tries to allocate billions of work items before it can return true.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: every array position is queued
- confidence: sure

## Repeated keyed subscriptions accumulate cleanup closures for a single listener
- where: packages/registry/src/emitter.ts:89 (createKeyedEmitter)
- scenario: Repeatedly attach the same stable callback to one key, relying on listener deduplication and retaining only the latest unsubscribe. Size stays at one while offs retains another closure per call for as long as the key stays live.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cleanup set uses unsubscribe identity instead of subscription identity
- confidence: sure

## A cached snapshot keeps removed registrants alive after clear
- where: packages/registry/src/reflectable.ts:190 (changed)
- scenario: Populate a long-lived registry with document-owned values, read entries once, then clear it on document teardown. The cached snapshot still holds all the cleared values and their shadowed registrants until someone next calls entries, even when the registry is never reflected again.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: writes invalidate the revision without releasing the old snapshot
- confidence: sure

## A NaN rank prevents subsequent higher-ranked values from reaching their proper tier
- where: packages/registry/src/reflectable.ts:243 (push)
- scenario: Push ranks 10, NaN, then 0 for one key, as can happen when a configurable rank is computed from an invalid number. NaN makes the insertion test false on both pushes, leaving rank 0 live above rank 10. An invalid rank should be rejected or normalized before it can break the stack ordering.
- evidence: read
- severity: low
- fix:
- size: function
- cause: non-orderable rank enters the ordered stack
- confidence: sure

## A child listener can observe held IDs missing during a parent clear
- where: packages/registry/src/extensionRegistry.ts:106 (settle)
- scenario: Register x and y in a parent, hold both through it in a child, subscribe to the child, then clear the parent. The first takeover emits synchronously while the second ID still has no own copy and no live parent entry. A child listener sees y absent even though the child holds it throughout the operation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: each takeover publishes before all affected holds settle
- confidence: sure

## Re-registering during takeover reversal loses the new child's hold
- where: packages/registry/src/extensionRegistry.ts:116 (relean)
- scenario: A child holds x through its parent. Release and re-register x with the same value on the parent in one tick. When the child's own reflection notifies that the temporary copy is removed, register x on the child again from the listener. That call installs a new lean because the old one is absent from both holding maps. Reversal then overwrites the new lean. Releasing the original child hold leaves no lean even though the new hold remains, so a later parent release drops x too early.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reversal publishes before restoring the holding token
- confidence: sure

## An intervening snapshot read prevents an ID from regaining its order on re-registration
- where: packages/registry/src/extensionRegistry.ts:226 (entries)
- scenario: Register x then y on a child, then register that same x value on the parent. Release the child's x and read child.entries(), which correctly returns y then x. Re-register x on the child in the same tick. It becomes a lean with x's original earlier order, but the cached entries still return y then x because the lean changed without a version bump.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lean order changes outside snapshot invalidation
- confidence: sure

## A wrapped parent's reacquired ID retains its obsolete order
- where: packages/registry/src/extensionRegistry.ts:151 (see)
- scenario: Use a forwarding parent wrapper as in the registry tests. Register parent x then child y, and read the child's entries. Release x, let the tick pass, then register x again without any intervening child read. Child entries still order x before y because the old sighting was never cleared. With a direct parent, the same sequence orders y before x.
- evidence: read
- severity: low
- fix:
- size: design
- cause: foreign parent history is inferred from occasional snapshots
- confidence: sure

## Cleared extension values remain retained by the merged entries cache
- where: packages/registry/src/extensionRegistry.ts:226 (entries)
- scenario: Reflect a long-lived child extension registry once, then remove the inherited or own entries during teardown. Even if the underlying reflection drops all its references, the child's merged entries cache holds the previous registrants until the next entries read.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: merged snapshot is invalidated only by a later read
- confidence: sure

## Uppercase German queries miss labels containing sharp S
- where: packages/registry/src/match.ts:33 (foldText)
- scenario: Searching for STRASSE does not find a label or tag named Straße. These are common uppercase and mixed-case forms of the same word, but lowercasing preserves ß and leaves SS as ss.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lowercase mapping lacks full case folding
- confidence: sure

## A negative infinite delay runs the callback immediately
- where: packages/registry/src/after.ts:7 (after)
- scenario: Pass -Infinity as a computed delay. The documented infinite-delay behavior is to never fire, but only positive infinity is intercepted and the timer receives -Infinity as its delay.
- evidence: read
- severity: low
- fix:
- size: line
- cause: infinity guard covers one sign
- confidence: sure

## A single takeover calls child subscribers twice at the same version
- where: packages/registry/src/extensionRegistry.ts:238 (subscribe)
- scenario: Subscribe to a child holding x through its parent, then release parent x. Taking x over emits from the child's store. The parent listener also calls notify, so the child subscriber sees two calls with the same resolved entries and version for the one transition.
- evidence: read
- severity: low
- fix:
- size: function
- cause: parent and own-store notifications publish the same settled state
- confidence: sure

## An override can move a continuously resolved ID when the parent releases it
- where: packages/registry/src/extensionRegistry.ts:269 (register)
- scenario: Register x in a parent, y in its child, then override x in the child. Child order starts as x then y. Releasing parent x moves the child's x after y although the ID stays present and its live registration stays the same.
- evidence: read
- severity: low
- fix:
- size: function
- cause: a local override records a new timestamp for an already resolved ID
- confidence: sure

## Sparse tags abort a query before it reaches later tags
- where: packages/registry/src/match.ts:26 (matchQuery)
- scenario: Allocate a two-element string array and assign only index 1 to 'boolean'. Querying for 'bool' with no matching text throws because find visits the empty slot and foldText receives undefined. The same entry can answer a tag lookup through hasTag.
- evidence: read
- severity: low
- fix:
- size: line
- cause: find visits holes and the predicate assumes a string
- confidence: sure

## Reentrant part creation can return two parts for one owner
- where: packages/registry/src/part.ts:16 (createPart)
- scenario: A part factory publishes a synchronous initialization event before returning, and a listener reads the same owner's part. The part is still absent from the weak map, so the second call constructs another part. If initialization publishes only once, the inner caller keeps the second part while the outer caller overwrites it. Publishing on every construction instead recurses until the stack overflows.
- evidence: read
- severity: low
- fix:
- size: function
- cause: in-progress construction is indistinguishable from a missing part
- confidence: sure

## Large valid documents can make the mutation generator exceed the argument limit
- where: packages/registry/src/testing/hostile.fixture.ts:85 (mutated)
- scenario: Give the fixture an arbitrary producing a flat JSON array with 200,000 entries. Path collection succeeds, but constantFrom receives more than 200,000 separate arguments and throws on Node instead of choosing one path. Nested wide arrays can hit the same limit earlier when pathsOf spreads a child's path list into push.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded path lists are spread into calls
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

<!-- done: 17 findings, files read: 25 -->
