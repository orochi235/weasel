## CSS unescaping consumes non-CSS whitespace after hex escapes
- where: packages/registry/src/cssString.ts:13 (cssUnescape)
- scenario: A CSS name contains a hex escape for A followed by a literal nonbreaking space and B. The decoder returns AB, dropping the nonbreaking space even though it is part of the name.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: JavaScript whitespace used as CSS whitespace
- confidence: sure

## CSS string continuations introduce line breaks into decoded strings
- where: packages/registry/src/cssString.ts:13 (cssUnescape)
- scenario: A quoted CSS value continues onto the next source line using a backslash immediately before LF. CSS joins the lines without a character at that position. The decoder returns the LF as part of the value.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: escape matcher treats escaped newline as an ordinary character
 
## A child loses a registered null when reading through its parent
- where: packages/registry/src/extensionRegistry.ts:272 (get)
- scenario: In a registry of nullable values, the parent registers null to mark a disabled extension. The child's has and entries see the registration, but get returns undefined and registering a different value through the child bypasses the conflict check.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: nullish fallback treats a valid value as absence
- confidence: sure

## A registration in a parent change listener can attach to a displaced hold
- where: packages/registry/src/extensionRegistry.ts:353 (register)
- scenario: Subscribe to the parent before the child begins leaning on its A registration. When the parent replaces A with B, register B on the child in that earlier listener. Lookup sees B, but register increments the old A hold. The child's later settlement deletes that hold, so when the parent releases B the child loses B despite its outstanding registration.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: idempotent registration reuses unsettled lean without checking its value
- confidence: sure

## Equivalent registrations can lose the parent's value on takeover
- where: packages/registry/src/extensionRegistry.ts:360 (register)
- scenario: With a same comparator based on an extension's id, the parent registers an object A and the child registers a distinct equivalent object B. The child initially resolves A. Releasing the parent registration exposes B, even though an idempotent registration is meant to retain the resolved value.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inherited hold records the incoming value instead of the resolved value
- confidence: sure

## Appending an array to itself keeps extending the iteration
- where: packages/registry/src/appendAll.ts:4 (appendAll)
- scenario: A caller doubles a small list in place with appendAll(list, list). Every push extends the same array the iterator reads, so the operation grows until it hits an allocation or array limit. The documented spread equivalent appends the original elements once.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: iteration over a source whose length grows on each write
- confidence: sure

## Canonically equivalent Greek text can fold to different search keys
- where: packages/registry/src/match.ts:34 (foldText)
- scenario: Searching a polytonic Greek label containing U+1F80 with its canonically decomposed spelling U+03B1 U+0313 U+0345 misses. The precomposed letter expands its capital into two letters, while the decomposed sequence is only composed after the expansion pass.
- evidence: read
- severity: low
- fix:
- size: line
- cause: canonical composition runs after per-character case expansion
- confidence: sure

## Codec coverage rules for symbol fields are silently skipped
- where: packages/registry/src/coverage.ts:50 (lostRulesOf)
- scenario: A typed export item carries metadata under an enumerable symbol key and its Coverage table declares a lost rule for that key. Both lossesOf and lossReporter return without reporting the metadata because Object.entries excludes the symbol.
- evidence: read
- severity: low
- fix: packages/registry/src/testing/sweepCoverage.ts
- size: design
- cause: coverage accepts symbol keys but compiles only string keys
- confidence: sure

## The coverage sweep accepts a lost field that the codec actually writes
- where: packages/registry/src/testing/sweepCoverage.ts:56 (probe)
- scenario: A field marked lost is added to the codec output while the writer still emits the old loss warning. The sweep accepts the expected warning without comparing the output, so it misses the stale loss declaration.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: lost branch checks warning presence alone
- confidence: sure

## The vocabulary sweep can flag configured unknown-key filtering as a fault
- where: packages/registry/src/testing/sweepCoverage.ts:129 (sweepVocabulary)
- scenario: A vocabulary skips unknown keys beginning with sweep_, or declares sweep_stray_key as a read key. The sweep always injects sweep_stray_key and demands an unknown-key warning despite the vocabulary's rules.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed probe key assumes it is unknown and unfiltered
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

<!-- done: 10 findings, files read: 34 -->
