## Appending an array to itself never finishes normally
- where: packages/registry/src/appendAll.ts:4 (appendAll)
- scenario: A caller duplicates an array of selected IDs with `appendAll(ids, ids)`. The iterator keeps visiting newly appended IDs until memory or the array length limit runs out. It should append each original ID once, as the spread call it replaces does.
- evidence: read
- severity: medium
- size: function
- cause: live iteration over the destination
- confidence: sure

## A hex escape consumes a nonbreaking space from a CSS family name
- where: packages/registry/src/cssString.ts:13 (cssUnescape)
- scenario: A quoted family containing a hex escape for A followed by a literal U+00A0 and B is decoded as AB. U+00A0 is part of the family name and must survive because it cannot terminate a CSS hex escape as whitespace.
- evidence: read
- severity: low
- size: line
- cause: JavaScript whitespace class used for CSS whitespace
- confidence: sure

## CSS string continuations decode as literal line breaks
- where: packages/registry/src/cssString.ts:13 (cssUnescape)
- scenario: Pass a CSS string body containing A, a backslash immediately followed by LF, then B. The decoder returns A and B separated by LF. CSS removes the continuation and reads AB. With CRLF the decoder keeps both line break units.
- evidence: read
- severity: low
- size: function
- cause: escaped newline falls through to literal character decoding
- confidence: sure

## Reentering a loss reporter defeats its once-per-sentence guarantee
- where: packages/registry/src/coverage.ts:79 (lossReporter)
- scenario: A report callback synchronously submits a second item with the same lost field, for example through a warning subscriber. The nested call reports the same sentence again because the outer call only removes it from pending after calling report. If every report submits another such item the calls recurse until a stack overflow.
- evidence: read
- severity: low
- size: function
- cause: deduplication state committed after callback
- confidence: sure

## A child registry drops a null value inherited from its parent
- where: packages/registry/src/extensionRegistry.ts:272 (get)
- scenario: Register null in a parent of type `ExtensionRegistry<string | null>` and create a child. The child lists the null entry and returns true from has, but get returns undefined. Registering a different value in the child then bypasses the required replace option.
- evidence: read
- severity: medium
- size: line
- cause: nullish fallback treats a registered null as missing
- confidence: sure

## Numeric probes can narrow to impossible literal key types
- where: packages/registry/src/getOwn.ts:10 (hasOwnKey)
- scenario: Probe `{ '0': 'zero' }` with a `PropertyKey` whose runtime value is the number 0. The guard returns true and TypeScript narrows the probe to the string literal '0'. Calling a string method on the narrowed key then throws.
- evidence: read
- severity: low
- size: design
- cause: type predicate models stringification in only one direction
- confidence: sure

## Registering a replacement from a parent listener can return a dead release
- where: packages/registry/src/extensionRegistry.ts:353 (register)
- scenario: Subscribe a listener to the parent, then let a child claim the parent's A. Replace A with B in the parent. If the earlier listener now registers B in the child, get sees B but register increments the old A lean's count. The later settle listener drops the A lean. Releasing B from the parent then leaves the child empty despite its outstanding B registration.
- evidence: read
- severity: medium
- size: function
- cause: an unsettled lean is reused without checking its value
- confidence: sure

## Equivalent child registrations can change the value when the parent releases
- where: packages/registry/src/extensionRegistry.ts:359 (register)
- scenario: Compare shader registrations by source text. The parent holds object A and the child registers distinct object B with the same source. The child initially resolves A, but the parent's release makes it resolve B without a replacement. The documented idempotent hold should take over the registration it already resolved, including its identity.
- evidence: read
- severity: medium
- size: function
- cause: lean retains the supplied value instead of the resolved value
- confidence: sure

## Coverage ignores symbol fields even when their rules say to warn
- where: packages/registry/src/coverage.ts:50 (lostRulesOf)
- scenario: A codec uses an enumerable symbol as an in-memory metadata key and declares its loss in the required Coverage table. Both lossesOf and lossReporter skip that rule when the metadata is set. Either the coverage APIs must process the declared key or the type must reject it.
- evidence: read
- severity: low
- fix: packages/registry/src/testing/sweepCoverage.ts
- size: design
- cause: string-only enumeration of a property-key table
- confidence: sure

## A loss sweep can credit a warning already present on the baseline
- where: packages/registry/src/testing/sweepCoverage.ts:58 (probe)
- scenario: Two dropped fields share one warning sentence and the sample's given fields already trigger it for the first. A writer silently dropping the second passes the sweep because the sentence occurs even on the baseline. The sweep should expose that the probe cannot verify the second field's warning.
- evidence: read
- severity: low
- size: function
- cause: warning assertion ignores the baseline
- confidence: sure

## Vocabulary sweeps let inherited properties satisfy loss exemptions
- where: packages/registry/src/testing/sweepCoverage.ts:123 (sweepVocabulary)
- scenario: A rule excuses a loss when a companion key named constructor is present. The baseline has no such key. The sweep supplies the inherited Object constructor and expects silence, while bagOf supplies undefined and the real codec correctly warns.
- evidence: read
- severity: low
- size: line
- cause: test lookup uses prototype-chain access
- confidence: sure

## A list warning replaces a standalone warning with the same lead
- where: packages/registry/src/warnings.ts:19 (all)
- scenario: Call add('Unsupported style') and list('Unsupported style', 'shadow'). The standalone warning disappears and only the list is returned, even though the calls added distinct messages. The result should preserve both in encounter order.
- evidence: read
- severity: low
- size: function
- cause: standalone text and list lead share the same identity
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

<!-- done: 12 findings, files read: 34 -->
