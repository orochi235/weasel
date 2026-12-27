## An idle child’s own reflection retains the last removed values it listed
- where: packages/registry/src/extensionEntries.ts:84 (createOwnReflection)
- scenario: Create a child registry, register an object under a local id, and read child.own.entries() once. Discard the returned array, release the id, and keep the child alive without further own-reflection reads or subscribers. The store drops the object, but the own reflection keeps it strongly through current indefinitely. Releasing that registration should let the object be collected once callers have dropped their snapshots.
- evidence: read
- severity: medium
- size: function
- cause: strong snapshot with only read-time or subscribed invalidation
- confidence: sure

## An optional table key is incorrectly ruled out when its property is absent
- where: packages/registry/src/getOwn.ts:32 (hasOwnKey)
- scenario: Pass a table parameter typed { label?: string } and a probe typed 'label' | 'other'. With {} and 'label', the false branch runs with a runtime value of 'label', but TypeScript narrows the probe to 'other'. A typechecked branch that returns the probe as 'other' can therefore return 'label'. The key is declared but optional, so an own-property miss cannot rule it out. This needs no extra runtime keys beyond the declared type.
- evidence: read
- severity: low
- size: design
- cause: negative narrowing based on optional keys
- confidence: sure

## A child’s own reflection can keep reporting a released registrant after re-registration
- where: packages/registry/src/extensionEntries.ts:46 (sameEntries)
- scenario: Register x in a child with value 'v' and source 'plugin', then save child.own.entries()[0].live. Release x and register it again with the same value and source before the next own-reflection read, with no reflection subscriber. The merged reflection reports the new live registrant, but the own reflection reports the old one indefinitely because the key, value and source compare equal. A caller tracking registrations by live identity should see the new registrant.
- evidence: read
- severity: low
- size: function
- cause: snapshot comparison ignores registration identity
- confidence: sure

## A child can keep an ended foreign-parent registration in its old position
- where: packages/registry/src/extensionRegistry.ts:144 (createSeenOrder.refreshOrder)
- scenario: Use a parent from another module, as in the foreign-parent ordering tests. Register x and then y, and read the child’s entries. Release x, allow the tick to end, and register x again without any intervening child calls. The parent now lists y, x, but the child still lists x, y because its saved order sees the same key set. A new registration after the place-holding tick should follow y in both reflections.
- evidence: read
- severity: medium
- size: function
- cause: an order cache keyed only by membership misses changes in parent sequence
- confidence: sure

## A reserved local position can override the earlier position of an inherited id
- where: packages/registry/src/extensionRegistry.ts:107 (createOwn.put)
- scenario: Register parent x, release it, then in the same tick register child y and child x while the parent has no x. Re-register parent x so it reclaims its original place before y. Release child x and register a different child value for x with replace: true. The child still lists x, y while the parent holds x. On releasing parent x, the child flips to y, x even though it owns its replacement throughout. The replacement computes the inherited earlier place but put retains the later reservation left by the child's previous release.
- evidence: read
- severity: medium
- size: function
- cause: an old local reservation wins over the resolved id’s current order
- confidence: sure

## The writer coverage sweep can pass a field value the codec silently drops
- where: packages/registry/src/testing/sweepCoverage.ts:120 (sweepCoverage)
- scenario: Sweep an optional dash field marked kept with base or given already setting one dash pattern. A codec writes that baseline pattern, but silently drops the different valid pattern supplied as the sample, producing the same solid stroke as if dash had been omitted. The sweep passes because the result differs from the dashed baseline. It should flag the loss by also comparing with the field omitted, as the reader sweep does when a baseline already sets the key.
- evidence: read
- severity: low
- size: function
- cause: writer probes only the prefilled baseline
- confidence: sure

## An unrelated warning can satisfy the unknown-key coverage check
- where: packages/registry/src/testing/sweepCoverage.ts:226 (sweepVocabulary)
- scenario: Use the documented stray option with key 'light'. The reader drops that key and gives a generic warning such as 'Highlighting was ignored.' whenever additional metadata is supplied. The warning is new and contains 'light' as a substring, so the sweep passes even though the reader never named the unknown key.
- evidence: read
- severity: low
- size: function
- cause: substring matching accepts part of an unrelated word as a key
- confidence: sure

## Wall-clock changes alter long elapsed-time delays
- where: packages/registry/src/after.ts:16 (after)
- scenario: Schedule the documented long-delay path for 30 days. Advance the system date by a week before the first timer wakes, as can happen when correcting a machine clock. At the first wake, roughly 24.9 elapsed days in, the wall-clock deadline is already past and the callback is queued immediately. It should still wait roughly five elapsed days. A backward correction extends the wait by the corresponding amount.
- evidence: read
- severity: low
- size: function
- cause: an elapsed-time countdown uses the adjustable calendar clock
- confidence: sure

## The finite-number guard narrows non-finite numbers out of the false branch
- where: packages/registry/src/isFiniteNumber.ts:3 (isFiniteNumber)
- scenario: A caller validates an imported value typed string | number, as the README suggests for external values. JSON.parse('1e400') produces Infinity, so the guard returns false, but TypeScript narrows the value to string and accepts value.trim() in that branch. The call throws because the value is still a number. The guard needs a finite subset type or a signature that leaves numbers possible in the false branch.
- evidence: read
- severity: low
- size: design
- cause: the predicate names all numbers while testing only finite ones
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
packages/registry/src/extensionEntries.ts
packages/registry/src/extensionLeans.ts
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
packages/registry/src/xmlParseError.ts

<!-- done: 9 findings, files read: 39 -->
