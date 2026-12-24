## A coverage sweep accepts a dropped-field warning already present in the baseline
- where: packages/registry/src/testing/sweepCoverage.ts:59 (probe)
- scenario: Two fields share a loss sentence and the baseline or sample's given fields already trigger it. A codec that ignores the probed field entirely passes because the sweep only checks whether the sentence is present. The sweep needs an isolated baseline or should flag the probe as inconclusive.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: warning presence checked without isolating the baseline
- confidence: sure

## A coverage sweep accepts a written field declared lost
- where: packages/registry/src/testing/sweepCoverage.ts:57 (probe)
- scenario: A writer starts serializing a formerly unsupported field but still emits its old loss warning. A changed output with the expected sentence passes the lost-rule branch, leaving the coverage table and warning stale.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lost-rule branch checks warnings alone
- confidence: sure

## Child registries retain removed inherited entries after the last read
- where: packages/registry/src/extensionRegistry.ts:240 (createEntryReader)
- scenario: A long-lived child reads its entries while a parent plugin is loaded, then the parent removes that plugin. With no subsequent child mutation or entries read, the child keeps the frozen array and its removed plugin values alive indefinitely. A later reader gets the right result, but teardown should release the stale snapshot even when nobody reads again.
- evidence: read
- severity: medium
- fix: packages/registry/src/extensionChanges.ts
- size: design
- cause: parent snapshot invalidation is lazy and cache holds entries strongly
- confidence: sure

## The mutation fixture changes untouched undefined fields
- where: packages/registry/src/testing/hostile.fixture.ts:69 (clone)
- scenario: Extend the existing fixture case with an explicit undefined field, then retype its sibling: mutate({ a: undefined, b: 1 }, ['b'], { op: 'retype', to: 'one' }). The result loses the own key a as well as changing b. The fixture promises one change and already exercises explicitly undefined fields.
- evidence: read
- severity: low
- fix:
- size: function
- cause: JSON round-trip drops undefined fields
- confidence: sure

## Own-key narrowing can give a field the wrong value type
- where: packages/registry/src/getOwn.ts:21 (hasOwnKey)
- scenario: A reader accepts a table typed { count: number } and a string field name. Pass a variable initialized to { count: 1, label: 'shape' } and request label. The guard passes, so table[key].toFixed() typechecks as a read of count, then throws on the string. The guard needs to account for extra own properties on structurally typed objects.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: own properties are treated as declared keys of an open object type
- confidence: sure

## A coverage sweep misses a dropped-detail warning when output changes
- where: packages/registry/src/testing/sweepCoverage.ts:51 (probe)
- scenario: A field declared warned contains two details and the writer approximates it by writing one. If the writer forgets the warning for the discarded detail, the changed output alone passes the probe. A warned rule explicitly delegates the loss warning to the codec and the sweep should check that it is emitted.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: warned rules share the success condition for kept and read rules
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
