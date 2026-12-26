## A valid XHTML parsererror element is reported as a parse failure
- where: packages/registry/src/xmlParseError.ts:7 (xmlParseError)
- scenario: Parse '<html xmlns="http://www.w3.org/1999/xhtml"><body><parsererror>Example</parsererror></body></html>' as XML. The helper returns the authored element as a parse error, although its contract says a well-formed document's own element is ignored.
- evidence: read
- severity: low
- size: function
- cause: namespace lookup without checking the browser's error document structure
- confidence: sure

## The writer coverage sweep accepts unwarned loss for individual samples
- where: packages/registry/src/testing/sweepCoverage.ts:56 (probe)
- scenario: Give a warned field two non-default samples. The writer silently approximates the first sample, changing the output and dropping information, and warns for the second. The sweep passes both because the first changed the output and the aggregate warning count is positive. The warned rule requires the codec to warn of each loss.
- evidence: read
- severity: low
- size: design
- cause: a per-field warning count substitutes for a per-sample expectation
- confidence: sure

## A disappearing baseline warning can satisfy the sweep's warning requirement
- where: packages/registry/src/testing/sweepCoverage.ts:47 (probe)
- scenario: A reader's baseline emits a missing-label warning. Setting a declared read key suppresses that warning and otherwise leaves the output unchanged because the reader drops the key. The sweep passes the sample as warned even though the reader emitted no warning for dropping it. The same happens to a writer's kept or warned sample.
- evidence: read
- severity: low
- size: function
- cause: all differences in warning lists count as a warning emitted for the sample
- confidence: sure

## Vocabulary sweeps can skip the unknown-key test entirely
- where: packages/registry/src/testing/sweepCoverage.ts:148 (sweepVocabulary)
- scenario: A codec reserves an 'app:' prefix and uses skip: (key) => !key.startsWith('app:') to ignore other programs' metadata. A reader silently drops every undeclared 'app:' key. The sweep reports no fault because all its synthesized keys have other prefixes and are skipped. An undeclared 'app:' key should exercise the promised unknown-key check.
- evidence: read
- severity: low
- size: design
- cause: a fixed probe namespace with no way to supply a reportable unknown key
- confidence: sure

## The child own reflection changes answers midway through parent notification
- where: packages/registry/src/extensionRegistry.ts:242 (createExtensionRegistry)
- scenario: Register x in a parent, subscribe to the parent, and then register the same x in its child. Release the parent's registration. The earlier parent listener sees child.get('x') still resolve but child.own.has('x') return false, even though only the child holds x now. A later parent listener sees child.own.has('x') return true. During same-tick handback the early listener can see the reverse discrepancy. The public own reflection should report the same ownership before and after the internal settlement.
- evidence: read
- severity: medium
- fix: packages/registry/src/extensionLeans.ts, packages/registry/src/extensionEntries.ts
- size: design
- cause: the own reflection exposes the temporary backing copy before lean settlement
- confidence: sure

## An own-key test can narrow a numeric miss to string
- where: packages/registry/src/getOwn.ts:21 (hasOwnKey)
- scenario: A table of display names contains { Infinity: 'Unlimited' }. In a function receiving string | number, the false branch of hasOwnKey(table, key) narrows key to string because NumericKey<'Infinity'> is number. A caller passing 42 reaches that branch, where a typechecked key.toUpperCase() throws. The false branch must still allow finite numbers.
- evidence: read
- severity: low
- size: design
- cause: the predicate models a single nonfinite numeric spelling as the whole number type
- confidence: sure

## A vocabulary can keep treating a changed loss rule as silent
- where: packages/registry/src/coverage.ts:121 (vocabulary)
- scenario: A configurable codec keeps its rules in a mutable Record<string, KeyRule>, initially sets color to 'read', and builds a vocabulary. After disabling color support, it sets color to { lost: 'Color was dropped.' }. readsKey now returns false and the returned vocabulary's rules expose the new loss rule, but bagOf still suppresses the warning because color is in its old silent set.
- evidence: read
- severity: low
- size: function
- cause: mutable rules are shared while their silent keys are captured once
- confidence: sure

## Updating a writer loss table leaves later loss checks using the old rules
- where: packages/registry/src/coverage.ts:55 (lostRulesOf)
- scenario: A writer uses a mutable table with color initially 'kept', calls lossesOf, then sets color to { lost: 'Color was dropped.' } when the target format changes. A subsequent lossesOf call with a non-default color and a newly constructed lossReporter both miss the warning. A fresh table with the same rules reports it.
- evidence: read
- severity: low
- size: design
- cause: the rule index is cached by object identity while mutable tables are accepted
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
