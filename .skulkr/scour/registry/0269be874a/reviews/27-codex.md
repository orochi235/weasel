## A child’s own reflection can keep reporting a released registrant after re-registration
- where: packages/registry/src/extensionEntries.ts:87 (refresh)
- scenario: Read child.own.entries() for a locally registered value, release it, then register the same value and source again before the next own-reflection read, with no own-reflection subscribers. Its next entries() still returns the released live registrant, and getVersion() stays unchanged. The new registration has a new live token, which the merged child reflection already reports.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: snapshot comparison omits registrant identity
- confidence: sure

## An idle child’s own reflection retains values after clear
- where: packages/registry/src/extensionEntries.ts:84 (createOwnReflection)
- scenario: A host inspects child.own.entries(), discards the returned snapshot, clears the child, and keeps the child registry for reuse. With no own-reflection subscriber or subsequent snapshot read, current still strongly retains every cleared registration and its value. The host can continue using child.get() and child.entries() indefinitely without releasing that snapshot.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: strong snapshot refreshed only on own-reflection access
- confidence: sure

## Replacing a hold through the parent can revive an obsolete local order
- where: packages/registry/src/extensionRegistry.ts:299 (register)
- scenario: Have the parent register and release x, then register y and x locally in the child. In the same tick, reacquire the parent’s x, release the child’s local x, and have the child register the parent’s value, so it now holds x through the parent at the parent’s earlier place. Replace that child hold with a different value using replace: true, then release the parent’s x. The child’s x moves from before y to after y because put reused the earlier local registration’s reserved place instead of the hold’s place computed by register.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reserved local order overrides the order of the active hold
- confidence: sure

## An absent optional field makes hasOwnKey narrow a valid key out of the false branch
- where: packages/registry/src/getOwn.ts:31 (hasOwnKey)
- scenario: Pass a valid table typed { dark?: string } with value {}, and a key typed 'dark' | 'dim' whose value is 'dark'. The check returns false, where TypeScript narrows the key to 'dim'. A lookup such as dimLabels[key].toUpperCase() in that branch typechecks for dimLabels = { dim: 'Dim' } and throws at runtime. The key is declared optional, so the case requires no extra runtime properties.
- evidence: read
- severity: low
- fix:
- size: design
- cause: guard treats optional literal keys as guaranteed own properties
- confidence: sure

## readsKey narrows away all strings on a miss against an open vocabulary
- where: packages/registry/src/coverage.ts:202 (readsKey)
- scenario: Build a vocabulary from a Readonly<Record<string, 'read'>> populated with color alone, then check the string 'shadow'. The false branch runs with 'shadow', but the predicate specializes to key is string and narrows the probe to never there. A typed exhaustiveness check can therefore throw on an ordinary unknown key.
- evidence: read
- severity: low
- fix:
- size: design
- cause: a dictionary index signature is treated as an exhaustive set of own keys
- confidence: sure

## Same-as-unset reader samples are compared with an explicitly set base
- where: packages/registry/src/testing/sweepCoverage.ts:106 (probe)
- scenario: Sweep a read stroke key with base stroke '#000', changes ['red'], and same ['default']. The reader draws red for red, black for '#000', and gray both for 'default' and for an absent stroke key. The sweep faults the correct 'default' sample because it compares gray with the base’s black, even though sweepVocabulary supplies the result for the file with stroke removed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: same samples ignore the unset baseline
- confidence: sure

## The stray-key check can pass on a warning that never names the key
- where: packages/registry/src/testing/sweepCoverage.ts:226 (sweepVocabulary)
- scenario: Use an explicit stray key 'x' and a reader that emits 'Extra properties were ignored.' for any unknown property, dropping its name. The new warning contains the letter x inside 'Extra', so the sweep passes the check that requires a warning naming x.
- evidence: read
- severity: low
- fix:
- size: function
- cause: arbitrary substring accepted as a key name
- confidence: sure

## Clearing an otherwise redundant parent hold advances the child reflection
- where: packages/registry/src/extensionRegistry.ts:303 (clear)
- scenario: A parent registers x and its child registers that same value with no local copy or earlier order for x. With a child subscriber, clearing the child advances its version, replaces its entries snapshot, and calls the subscriber, even though the parent still supplies exactly the same entry in the same place. Calling the sole child disposer in the same starting state leaves the version, snapshot, and subscriber untouched.
- evidence: read
- severity: low
- fix:
- size: function
- cause: clear counts removed holds without checking whether they affected the reflection
- confidence: sure

## The coverage sweep throws while formatting a valid bigint sample
- where: packages/registry/src/testing/sweepCoverage.ts:34 (show)
- scenario: Sweep a writer for { count: bigint } with base count 1n and a kept sample of 2n. A writer that outputs the decimal string has changed its output correctly, but the sweep throws in JSON.stringify before judging the sample. The storage package’s JSON adapter already exercises bigint values that serialize as decimal digits.
- evidence: read
- severity: low
- fix:
- size: function
- cause: diagnostic formatter assumes every sample supports JSON.stringify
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
