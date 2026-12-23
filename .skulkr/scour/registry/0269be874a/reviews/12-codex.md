## CSS string continuations introduce line breaks into decoded text
- where: packages/registry/src/cssString.ts:12 (cssUnescape)
- scenario: A stylesheet splits a quoted family name across lines with a backslash followed by LF between Open and Sans. CSS joins the lines as OpenSans, but the decoder inserts the line feed into the family name.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: escaped newline treated as a literal character
- confidence: sure

## A child reads a stale inherited value when its parent replaces it with null
- where: packages/registry/src/extensionRegistry.ts:272 (get)
- scenario: In a registry of string | null values, a parent registers a string, a child holds that same string, and the parent replaces it with null. During a parent notification registered before the child's settlement callback, child.get returns the old string while child.entries reports the inherited null.
- evidence: read
- severity: low
- fix:
- size: line
- cause: nullish fallback treats a registered null as absent
- confidence: sure

## CSS hex escapes consume a following nonbreaking space
- where: packages/registry/src/cssString.ts:13 (cssUnescape)
- scenario: A quoted font family has a hex escape for A immediately followed by a literal U+00A0 and the word Sans. Browsers preserve that nonbreaking space as part of the name. The decoder consumes it as the escape terminator and looks up ASans.
- evidence: read
- severity: low
- fix:
- size: line
- cause: JavaScript whitespace class is broader than CSS whitespace
- confidence: sure

## Appending an array to itself keeps growing until it throws
- where: packages/registry/src/appendAll.ts:4 (appendAll)
- scenario: A caller doubles an array's contents with appendAll(items, items). The array iterator sees each newly appended item and the loop grows the array indefinitely until it hits a runtime limit. It should append exactly the original contents once.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: iteration follows a length the loop keeps increasing
- confidence: sure

## A parent and child disagree on registration order after a queued re-registration
- where: packages/registry/src/extensionRegistry.ts:318 (createRelease)
- scenario: A parent has registered a then b. Its subscriber queues a microtask to register a again when a is released, as a plugin could do when reconciling registrations after notification. The store's queued cleanup runs first and the parent appends a after b. The extension registry's order cleanup runs last, sees a held again, and keeps its old order stamp. A child with no registrations lists a before b indefinitely.
- evidence: read
- severity: medium
- fix: packages/registry/src/reflectable.ts
- size: function
- cause: store order and extension order expire on opposite sides of subscriber notification
- confidence: sure

## Reading all claims can keep released values alive for the lifetime of the slot
- where: packages/registry/src/claims.ts:66 (createClaims)
- scenario: A long-lived dialog or canvas slot has its all() snapshot read while its owner is open. That owner and the snapshot reader then unmount. Even if every claim is released, the slot retains the old registrants and their values until another caller reads all(). The internal snapshot should stop retaining released owners when it becomes stale.
- evidence: read
- severity: low
- fix:
- size: function
- cause: snapshot is invalidated only on the next read
- confidence: sure

## Coverage sweeps accept a warning that was already present without the tested field
- where: packages/registry/src/testing/sweepCoverage.ts:60 (probe)
- scenario: A writer already warns that a feature is unsupported for a field present in the baseline. A second field uses the same loss sentence, and the test supplies a sample that changes only that second field. Even if the writer never handles the second field, the sweep passes because the baseline warning is also present in the sample result. The sample cannot establish that setting the second field was diagnosed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: required warning check ignores baseline warnings
- confidence: sure

## A codec loss rule can report an inherited field omitted by the writer
- where: packages/registry/src/coverage.ts:60 (lossesOf)
- scenario: A writer accepts an object with an optional constructor field, with a loss rule declared under constructor. An ordinary object literal that omits the field inherits Object.prototype.constructor. The loss helpers read that function and report a loss for a field the caller did not set.
- evidence: read
- severity: low
- fix:
- size: line
- cause: both loss helpers use prototype-chain lookup for field presence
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
packages/registry/src/testing/hostile.fixture.ts
packages/registry/src/testing/sweepCoverage.ts
packages/registry/src/valueStore.ts
packages/registry/src/warnOnce.ts
packages/registry/src/warnings.ts
packages/registry/src/xmlEscape.ts

<!-- done: 8 findings, files read: 34 -->
