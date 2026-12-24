## A coverage rule can declare a field both inert and lost
- where: packages/registry/src/coverage.ts:19 (FieldRule)
- scenario: Declare a field rule as `{ inert: 'format ignores it', lost: 'Field dropped' }` in a table checked with `satisfies Coverage<T>`. The union accepts both properties, so lossesOf reports the field while sweepCoverage treats the same rule as inert and flags the warning. The table should reject the contradictory declaration.
- evidence: read
- severity: low
- fix: packages/registry/src/coverage.ts
- size: design
- cause: overlapping rule variants
- confidence: sure

## CSS string tokens lose embedded NUL characters silently
- where: packages/registry/src/cssString.ts:7 (cssString)
- scenario: Serialize a text label containing an embedded NUL, such as a label imported from JSON with a Unicode escape. The generated token contains a raw NUL, which CSS preprocessing replaces with U+FFFD, despite the helper's round-trip contract. CSS cannot represent NUL in a string token, so the API needs an explicit loss policy.
- evidence: read
- severity: low
- fix: packages/registry/src/cssString.ts
- size: design
- cause: round-trip contract includes unrepresentable text
- confidence: sure

## Same-tick parent replacement leaves a child's old value live until the microtask
- where: packages/registry/src/extensionRegistry.ts:129 (relean)
- scenario: Register x as "old" in the parent and hold the same value in the child. Release the parent's registration and immediately register x as "new" there. The child has taken over "old" and keeps returning it, including during the notification of the new parent registration. A child registration of "new" in that notification throws a conflict. The documented same-tick replacement should retire the old hold and resolve the new parent value when the replacement arrives.
- evidence: read
- severity: medium
- fix: packages/registry/src/extensionRegistry.ts
- size: design
- cause: takeover reconciles only in a queued microtask
- confidence: sure

## A grandchild can capture the wrong registration order before its parent reads foreign entries
- where: packages/registry/src/extensionRegistry.ts:289 (createExtensionRegistry)
- scenario: Use the forwarding parent adapter pattern from extensionRegistry.test.ts as the root, register a then x there, and create a child and grandchild without reading entries. The grandchild registers an explicit override of x, then registers b. Its parent has not populated seen, so the override records a new order. The first grandchild entries read backfills the inherited order, but b sorts before both inherited ids because its order was assigned before the backfill. The expected order is a, x, b.
- evidence: read
- severity: low
- fix: packages/registry/src/extensionRegistry.ts
- size: function
- cause: foreign order initialization does not propagate through nested registries
- confidence: sure

## Updating a configurable own property changes its descriptor
- where: packages/registry/src/setOwn.ts:6 (setOwn)
- scenario: Use setOwn to update a writable, configurable, non-enumerable own property on a record. Ordinary assignment preserves its visibility. This helper makes it enumerable, so subsequent Object.keys or JSON serialization includes the property.
- evidence: read
- severity: low
- fix: packages/registry/src/setOwn.ts
- size: line
- cause: existing configurable keys receive new-property attributes
- confidence: sure

## A baseline warning can satisfy a lost-field probe
- where: packages/registry/src/testing/sweepCoverage.ts:59 (probe)
- scenario: Give a lost field a warning sentence that the codec already produces for another field set on the base or in sample.given. If the codec silently drops the field being tested and repeats only its baseline result, includes(sentence) still passes. The sweep should require evidence that the trial reported the newly introduced loss, or flag a baseline that cannot distinguish it.
- evidence: read
- severity: low
- fix: packages/registry/src/testing/sweepCoverage.ts
- size: function
- cause: lost warning assertion ignores the baseline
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
