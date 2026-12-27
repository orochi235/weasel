## The batch API documents successful callbacks as returning even when announcement throws
- where: packages/registry/src/changeBatch.ts:71 (batch)
- scenario: Create a batch with an announcer that throws, then call batch with a callback that calls changed and returns a result. The call throws after the write, as the batch test expects, but the API says it returns what the callback returns and sends the announcement error to console.error. The comment omits that logging applies only when the callback also throws.
- evidence: read
- severity: medium
- size: line
- cause: error contract omits the success path
- confidence: sure

## Case-insensitive search distinguishes capital sharp S from sharp S
- where: packages/registry/src/match.ts:36 (foldCodePoint)
- scenario: Search for `STRAẞE` against a label `Straße`. The capital sharp S folds to `ß`, but the lowercase sharp S folds to `ss`, so the label is missed.
- evidence: read
- severity: medium
- size: line
- cause: uppercase-first expansion differs between the two forms
- confidence: sure

## Looking up an inherited extension doubles the work at every layer that holds it
- where: packages/registry/src/extensionRegistry.ts:190 (createAnswers.get)
- scenario: Build a chain of scoped registries and register the same extension in each, so each child holds it through its parent. One lookup at depth 25 runs the root lookup over 33 million times. Each layer reads the parent directly and reads it again through isLive, blocking the caller for a single inherited lookup.
- evidence: read
- severity: medium
- fix: packages/registry/src/extensionLeans.ts
- size: function
- cause: repeated recursive parent lookup
- confidence: sure

## A child’s own reflection can keep reporting a released registrant after reacquisition
- where: packages/registry/src/extensionEntries.ts:46 (sameEntries)
- scenario: Register an extension locally in a child and read child.own.entries(). Release it and register the same value with the same source before the next own reflection read, with no own subscribers. The main reflection reports a new live registrant, while the own reflection keeps the released live token and old version because the key, value, and source compare equal.
- evidence: read
- severity: medium
- size: function
- cause: snapshot comparison ignores registration identity
- confidence: sure

## An idle child reflection retains released extension values
- where: packages/registry/src/extensionEntries.ts:84 (createOwnReflection)
- scenario: Read a child registry’s own entries while a plugin is registered, discard the returned array, then release the plugin and leave the child mounted with no own-reflection subscribers or later reads. The reflection’s strong current snapshot still retains the removed plugin value for the lifetime of the child, even after the store cleared its own snapshot.
- evidence: read
- severity: low
- size: function
- cause: strong lazy snapshot survives removal
- confidence: sure

## An absent optional key is wrongly excluded from the probe’s type
- where: packages/registry/src/getOwn.ts:32 (hasOwnKey)
- scenario: Check a probe typed as 'stroke' | 'fill' against a table typed { stroke?: string }, as with optional style overrides. When the table is empty and the probe is 'stroke', the check returns false and TypeScript treats the probe as 'fill'. A consumer can then return it from a function typed to return only 'fill'. The table has no undeclared own properties.
- evidence: read
- severity: low
- size: design
- cause: narrowing assumes optional table keys are present
- confidence: sure

## Coverage sweeps compare default samples against an explicitly set baseline
- where: packages/registry/src/testing/sweepCoverage.ts:106 (probe)
- scenario: Sweep a reader with base stroke '#000', a changes sample of 'red', and a same sample of '' that correctly reads as an omitted stroke. If the omitted stroke uses the inherited color, the sweep faults the correct reader for differing from black. The sweep already computes the omitted-stroke result for the changes checks but ignores it for same samples.
- evidence: read
- severity: medium
- size: function
- cause: unset samples use the populated baseline
- confidence: sure

## An unrelated warning can satisfy the unknown-key sweep by containing the key as a substring
- where: packages/registry/src/testing/sweepCoverage.ts:226 (sweepVocabulary)
- scenario: Pass the explicit stray key 'app' and a reader that emits 'Unsupported wrapping.' for unexpected attributes without naming them. That sentence is absent from the base and contains 'app' inside 'wrapping', so the sweep passes even though the reader never identifies the dropped key.
- evidence: read
- severity: low
- size: function
- cause: substring check accepts partial words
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

<!-- done: 8 findings, files read: 39 -->
