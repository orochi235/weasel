## A valid XHTML parsererror inside imported SVG is reported as an XML parse failure
- where: packages/registry/src/xmlParseError.ts:9 (xmlParseError)
- scenario: Import a well-formed SVG containing `<foreignObject><div xmlns="http://www.w3.org/1999/xhtml"><parsererror>Example</parsererror></div></foreignObject>`. The XHTML namespace scan returns the document's own element and packages/svg/src/parse.ts treats it as a parse failure. The helper's public contract promises to distinguish document content from parser diagnostics.
- evidence: read
- severity: low
- size: design
- cause: diagnosis by namespace and local name anywhere in the tree
- confidence: sure

## A preset key can make a vocabulary sweep accept a silently dropped sample
- where: packages/registry/src/testing/sweepCoverage.ts:132 (sweepVocabulary)
- scenario: Use base { stroke: '#000' }, as the Mermaid coverage test does, and give the 'read' key stroke a red sample. A reader that renders black for '#000' and silently falls back to its default for red passes the probe. Red differs from the black baseline, but produces exactly the same output and warnings as leaving stroke unset. The probe for stroke should omit it from the baseline while keeping it available for probes of other keys.
- evidence: read
- severity: low
- size: function
- cause: baseline retains the field or key under test
- confidence: sure

## A takeover can move an id after the microtask without invalidating the entries snapshot
- where: packages/registry/src/extensionRegistry.ts:96 (createOwn.put)
- scenario: In one turn, register x in the parent, release it, register y and then x in the child, and restore the parent's x. Release the child's x and register it again with the parent's value, creating a lean. Release the parent's x again. The takeover puts x in the child's store, whose reserved x place is after y, while the lean still reports the parent's older x place before y. When the promotion microtask drops the lean, x moves after y without a version bump. A retained entries() snapshot keeps x before y while a rebuild after any later write places x after y. Promoting the lean should preserve its place.
- evidence: read
- severity: medium
- size: function
- cause: takeover reuses a dormant local place instead of the live lean's place
- confidence: sure

## CoverageByKind silently drops the fields of a variant with multiple kind literals
- where: packages/registry/src/coverage.ts:31 (CoverageByKind)
- scenario: For `CoverageByKind<{ kind: 'line' | 'curve'; points: number[] } | { kind: 'text'; text: string }>`, both line and curve accept empty rule tables. Neither singleton kind matches the grouped member in Extract, so neither table requires a points rule. A codec can add or drop points without a type error or a loss warning from its table. Require the points rule for both kinds or reject grouped discriminants in the type.
- evidence: read
- severity: low
- size: design
- cause: singleton extraction excludes variants with union-valued discriminants
- confidence: sure

## A disappearing warning can make an unwritten field pass a coverage sweep
- where: packages/registry/src/testing/sweepCoverage.ts:47 (probe)
- scenario: A codec emits a default-color warning for an unset color, then silently drops an explicitly supplied color and returns the same output with no warnings. Declaring color 'warned' and testing an explicit color passes. The probe counts removal of the baseline warning as a warning for the sample. The 'read' branch also accepts this as evidence that a key was handled.
- evidence: read
- severity: low
- size: function
- cause: any difference in warning arrays counts as a new warning
- confidence: sure

## An unterminated CSS string keeps a trailing backslash that CSS discards
- where: packages/registry/src/cssString.ts:14 (cssUnescape)
- scenario: Give the SVG CSS tokenizer an EOF-terminated quoted value whose content is the letters foo followed by a single backslash. Its stringToken passes that content to cssUnescape, whose pattern requires a character after the backslash and preserves it. CSS string recovery at EOF discards the backslash, so the token's value should be foo. The escape reader needs string-context EOF handling, either through a mode or at its caller.
- evidence: read
- severity: low
- fix: packages/svg/src/cssTokens.ts
- size: line
- cause: string unescaping omits EOF recovery
- confidence: sure

## An asynchronous coverage sweep can abandon a rejected write
- where: packages/registry/src/testing/sweepCoverage.ts:111 (sweepCoverageAsync)
- scenario: A Promise-returning writer rejects on the baseline and throws synchronously when building the next trial's input. The first pass exits before Promise.all attaches handlers. The sweep rejects with the second error while the baseline rejection is left unhandled, which can fail the test runner independently. The writer type permits both failure modes.
- evidence: read
- severity: low
- size: function
- cause: trial collection can throw before existing promises are observed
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

<!-- done: 7 findings, files read: 39 -->
