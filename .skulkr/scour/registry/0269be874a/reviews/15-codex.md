## Appending an array to itself never finishes
- where: packages/registry/src/appendAll.ts:4 (appendAll)
- scenario: `appendAll(items, items)` on an existing nonempty list should duplicate its contents once, as the spread call this helper replaces would. The iterator sees each appended element and keeps growing the array until it fails.
- evidence: read
- severity: medium
- size: line
- cause: live iteration over the destination
- confidence: sure

## CSS hex escapes consume significant non-CSS whitespace
- where: packages/registry/src/cssString.ts:13 (cssUnescape)
- scenario: A CSS name containing the escaped letter `\41` immediately followed by a literal nonbreaking space and `B` should decode to A, nonbreaking space, B. The JavaScript whitespace class consumes the nonbreaking space as an escape terminator, yielding AB.
- evidence: read
- severity: medium
- size: line
- cause: JavaScript whitespace used for CSS tokenization
- confidence: sure

## Loss coverage silently drops symbol-keyed fields
- where: packages/registry/src/coverage.ts:49 (lostRulesOf)
- scenario: A codec with a unique-symbol metadata field can supply a required lost rule for that field in a typed Coverage table. Encoding an item with the metadata set produces no warning from lossesOf or lossReporter because Object.entries omits symbols.
- evidence: read
- severity: low
- size: design
- cause: coverage key types and runtime enumeration disagree
- confidence: sure

## Search misses long s under case folding
- where: packages/registry/src/match.ts:33 (foldText)
- scenario: Searching for "s" in a label containing the historical spelling "ſ" yields no match. The uppercase letter is S, but the expansion helper ignores uppercase mappings of the same length, leaving ſ in the folded label instead of s.
- evidence: read
- severity: low
- size: line
- cause: folding handles expansions and sigma but misses same-length mappings
- confidence: sure

## A child can resolve an old held value while its parent resolves null
- where: packages/registry/src/extensionRegistry.ts:272 (get)
- scenario: A nullable extension registry has an object registered in the parent and an equal registration held through it by a child. An earlier parent subscriber reads the child while the parent replaces the object with null. The child's entries expose null from the parent, but get returns the old held object because the nullish fallback treats null as missing. Only undefined denotes absence.
- evidence: read
- severity: medium
- size: line
- cause: nullish fallback conflates null with absence
- confidence: sure

## CSS string continuations decode to literal line breaks
- where: packages/registry/src/cssString.ts:13 (cssUnescape)
- scenario: A quoted font-family name split after "Open" with a backslash followed by a physical newline and then "Sans" denotes "OpenSans". The quoted-name path in packages/font/src/cssFamily.ts passes the continuation to cssUnescape, which retains the newline and changes the name when serializing it again.
- evidence: read
- severity: medium
- size: function
- cause: generic escape branch treats continuation as an escaped character
- confidence: sure

## An empty stack changes identity without a registry change
- where: packages/registry/src/reflectable.ts:251 (release)
- scenario: With holdPlace enabled, release the last registrant and capture stack(key). After the cleanup microtask, stack(key) returns a different empty array without any registration or notification. The stack contract promises stable identity until the key changes.
- evidence: read
- severity: low
- size: line
- cause: order reservation doubles as a distinct empty snapshot
- confidence: sure

## Array equality ignores the default distinction between a hole and undefined
- where: packages/registry/src/deepEqual.ts:36 (step)
- scenario: Compare an array with a hole from pbt.fixture.ts's arrayOf with a same-length array that explicitly stores undefined at that index. The default comparison returns true even though only the second array has the own enumerable index. The undefinedAsAbsent option is documented as false by default.
- evidence: read
- severity: low
- size: function
- cause: array index comparison bypasses own-key matching
- confidence: sure

## Plain warnings disappear when a list uses the same lead
- where: packages/registry/src/warnings.ts:19 (Warnings.all)
- scenario: Call add("Unsupported options"), then list("Unsupported options", "layout"). These represent two warning events with distinct final sentences. all() returns only "Unsupported options: layout." and silently removes the plain warning.
- evidence: read
- severity: low
- size: function
- cause: plain messages and list leads share one identity
- confidence: sure

## The vocabulary sweep can demand warnings for deliberately skipped keys
- where: packages/registry/src/testing/sweepCoverage.ts:129 (sweepVocabulary)
- scenario: A vocabulary skips keys prefixed with "sweep_" because that namespace belongs to another tool. A reader that honors the vocabulary passes the field probes but fails the final probe because its fixed sweep_stray_key is covered by skip. The helper reports a loss even though the reader followed its declared rule.
- evidence: read
- severity: low
- size: function
- cause: unknown-key probe ignores vocabulary exemptions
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
