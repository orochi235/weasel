## A valid SVG can be rejected because it contains an XHTML parsererror element
- where: packages/registry/src/xmlParseError.ts:9 (xmlParseError)
- scenario: Import an SVG such as `<svg xmlns="http://www.w3.org/2000/svg"><foreignObject><parsererror xmlns="http://www.w3.org/1999/xhtml">Example</parsererror></foreignObject><rect width="10" height="10"/></svg>`. The XML parser succeeds, but the namespace-wide search finds the authored element and the SVG reader rejects the whole document. The authored element should leave the valid SVG available to the reader.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a descendant's namespace and name alone are treated as proof of a parser diagnostic
- confidence: sure

## The coverage sweep accepts dropping a field when its only warning disappears
- where: packages/registry/src/testing/sweepCoverage.ts:47 (probe)
- scenario: A codec declares an option read and its base item emits a warning about using the default. A broken path suppresses that default warning when the option appears, ignores the option, and returns the exact same output with no warnings. A sweep of that option passes because the warning list changed, even though the option produced neither output nor a warning.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the loss check treats any warning-list difference as a new warning
- confidence: sure

## A truncated CSS string keeps a trailing backslash in its decoded value
- where: packages/registry/src/cssString.ts:14 (cssUnescape)
- scenario: While a stylesheet is being edited, it can end at the backslash in an unfinished quoted string, for example `font-family: "Inter\`. The SVG CSS tokenizer passes the unfinished contents to cssUnescape, whose expression leaves the final backslash in the family name. CSS string tokenization ignores a backslash immediately before end of input.
- evidence: read
- severity: low
- fix: packages/svg/src/cssTokens.ts
- size: function
- cause: the CSS string decoding path has no end-of-input escape case
- confidence: sure

## The own-key type guard can certify a key absent from the caller's declared type
- where: packages/registry/src/getOwn.ts:21 (hasOwnKey)
- scenario: A consumer passes an object with `label` and `count` through a parameter typed `{ label: string }`. Both fields still exist at runtime. With the probe `"count"`, hasOwnKey returns true and narrows the probe to `"label"`. The consumer can then return `table[key]` as a string and hand the caller a number, which throws when the caller invokes a string method.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: structural typing permits runtime own keys beyond keyof T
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

<!-- done: 4 findings, files read: 39 -->
