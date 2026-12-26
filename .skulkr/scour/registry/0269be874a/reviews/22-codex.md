## A well-formed SVG can be rejected as an XML parse error
- where: packages/registry/src/xmlParseError.ts:9 (xmlParseError)
- scenario: Import a well-formed SVG containing `<foreignObject><parsererror xmlns="http://www.w3.org/1999/xhtml">Example</parsererror></foreignObject>`. The namespace search finds the author's element and the SVG reader reports a parse error for the entire file. The helper promises to distinguish the parser's diagnostic from a document's own element.
- evidence: read
- severity: medium
- size: function
- cause: diagnostic namespace treated as proof of parse failure
- confidence: sure

## A reentrant parent update leaves a taken-over extension at the old identity
- where: packages/registry/src/extensionLeans.ts:92 (settleOne)
- scenario: A parent and child use the comparator `(a, b) => a.version === b.version`. Both register the same object for an id, then the parent releases it and the child takes it over. In the same tick the parent registers a distinct object of the same version. A parent listener installed before the child's hold clears the parent when it sees that object. The write watch updates the lean to the new object, but settling the now absent parent skips the copy because the lean is already taken. The child's get returns the new object while entries returns the old one, and after the microtask get also reverts to the old object. The child should keep the last equivalent identity it inherited.
- evidence: read
- severity: medium
- fix: packages/registry/src/extensionRegistry.ts, packages/registry/src/extensionEntries.ts
- size: function
- cause: takeover copy stays stale after a lean changes identity
- confidence: sure

## Excused loss samples can change codec output without failing the sweep
- where: packages/registry/src/testing/sweepCoverage.ts:63 (probe)
- scenario: A table declares a field lost except where its value is the default. Run a sweep with that default and a nondefault in changes. A codec that serializes the default, and correctly drops and warns for the nondefault, passes. The excused branch checks warnings only and bypasses the output check for a field declared lost. The emitted default should be caught just as it would be under the same samples list.
- evidence: read
- severity: low
- size: line
- cause: excused branch skips output validation
- confidence: sure

## Looking up a foreign parent's replacement can leave a displaced extension alive
- where: packages/registry/src/extensionRegistry.ts:180 (createAnswers.get)
- scenario: Use an ExtensionRegistry supplied by another module, as in the existing foreign-parent test wrapper. It holds x=old, and a child joins that value. A parent listener installed before the child joins sees x=new after a replacement, reads child.get('x') and gets new, then clears the parent. The child's lookup never passes the observed replacement to its lean, so the nested clear's settle sees only absence and takes old over. The child had already resolved new, which should have ended the hold of old.
- evidence: read
- severity: medium
- fix: packages/registry/src/extensionLeans.ts
- size: function
- cause: value reads bypass lean displacement tracking
- confidence: sure

## The coverage type accepts a table that omits one branch of a union
- where: packages/registry/src/coverage.ts:28 (Coverage)
- scenario: For `type Shape = { kind: 'dot'; radius: number } | { kind: 'line'; length: number }`, a `Coverage<Shape>` table containing just `kind` and `radius` typechecks. Passing it to `lossesOf<Shape>` on a line silently skips its length. The mapped type distributes over the union and accepts either table, despite the advertised exhaustive check. A table needs rules for all possible fields, or the API needs to require per-kind rules for this input.
- evidence: read
- severity: low
- size: design
- cause: homomorphic mapped type distributes over the source union
- confidence: sure

## A stray-key sweep can pass on a warning emitted before the key is added
- where: packages/registry/src/testing/sweepCoverage.ts:154 (sweepVocabulary)
- scenario: Sweep a reader whose baseline warnings already contain `sweep_stray_key`, for example in a warning quoting an input label. The first stray candidate is `sweep_stray_key`, so a reader that silently ignores it passes the substring check. The sweep should require a new warning naming the added key.
- evidence: read
- severity: low
- size: function
- cause: unknown-key probe never compares baseline warnings
- confidence: sure

## Long timers add a full remaining delay after a late wakeup
- where: packages/registry/src/after.ts:11 (after)
- scenario: Schedule the documented long-delay path for `LONGEST_TIMER_MS + 60_000`. If a laptop sleeps across the first timer's deadline and resumes after the full requested delay, the first callback subtracts exactly `LONGEST_TIMER_MS` and schedules another minute. The callback should be due on wakeup, since the entire requested wait has already elapsed.
- evidence: read
- severity: low
- size: function
- cause: timer chunks subtract nominal delay instead of elapsed time
- confidence: sure

## A trailing backslash is retained in a CSS string ending at EOF
- where: packages/registry/src/cssString.ts:14 (cssUnescape)
- scenario: Tokenize a partially typed quoted CSS string whose final character is one backslash. The SVG CSS lexer's stringToken deliberately consumes the unclosed string to EOF and gives its contents to cssUnescape. The pattern requires something after the backslash and leaves it in the token value. CSS string tokenization consumes the final backslash without appending anything to the string value.
- evidence: read
- severity: low
- fix: packages/svg/src/cssTokens.ts
- size: line
- cause: string escape at EOF has no matching branch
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
