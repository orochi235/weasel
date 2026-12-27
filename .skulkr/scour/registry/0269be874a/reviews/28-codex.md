## Optional own keys are ruled out by the type checker when missing
- where: packages/registry/src/getOwn.ts:32 (hasOwnKey)
- scenario: With a table typed `{ title?: string }` and initialized to `{}`, a probe typed `'title' | 'description'` can be `'title'` in the false branch. The predicate narrows that branch to `'description'`, making an exhaustive switch omit a reachable case. An optional declared key is allowed to be absent.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: the predicate treats optional keys as guaranteed own properties
- confidence: sure

## The child own reflection can retain a released registrant
- where: packages/registry/src/extensionEntries.ts:92 (refresh)
- scenario: Register a local value in a child and read `child.own.entries()`. Without a subscriber, release it and register the same value and source again. The next own entries read returns the original `live` token and its own version stays unchanged even though that token identifies the released registration. The same sequence on a root registry produces a new token and version.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the snapshot comparison ignores registrant identity
- confidence: sure

## A child entry exposes the old object during an equivalent parent replacement
- where: packages/registry/src/extensionEntries.ts:15 (merged)
- scenario: Use the equivalent-object sequence in packages/registry/src/extensionRegistry.test.ts:517. In the parent listener that clears the equivalent second object, read the child from an earlier listener of that clear, before the child's settling listener runs. The child's existing takeover copy still holds the first object, while the write watcher has already updated the lean to the second. `child.entries()[0].value` gives the first object while `child.get('a')` and `child.own.get('a')` give the second. After settling, all three give the second.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: merging trusts a takeover copy after its corresponding lean changes value
- confidence: sure

## Widening a vocabulary can make a successful read-key check narrow to never
- where: packages/registry/src/coverage.ts:152 (ReadKey)
- scenario: Put the rules `{ title: 'read' }` in a `Readonly<Record<string, KeyRule>>` variable, then pass it to `vocabulary`. The exported predicate answers true for `title`, but its true branch narrows the string to `never`. Code can pass this allegedly unreachable value to an exhaustive-case error function and throw on a supported key. The bag type also rejects every lookup even though the vocabulary reads some keys.
- evidence: read
- severity: low
- fix:
- size: design
- cause: a widened rule type is treated as proof that no key is readable
- confidence: sure

## Literal NUL in CSS is decoded differently from its escaped spelling
- where: packages/registry/src/cssString.ts:13 (cssUnescape)
- scenario: Pass CSS string contents containing a literal U+0000, for example a stylesheet pasted from an external source with a NUL in a quoted font family. CSS preprocessing reads the NUL as U+FFFD, as does this helper for the hex spelling `\0`, but the helper returns the literal NUL untouched. An actual U+FFFD family name and the CSS spelling that refers to it then compare differently.
- evidence: read
- severity: low
- fix:
- size: function
- cause: raw input bypasses CSS character replacement
- confidence: sure

## Moving the wall clock can shorten or extend a long timeout
- where: packages/registry/src/after.ts:16 (after)
- scenario: Schedule a 30-day wait and advance the system clock by a week while the machine stays awake. When the first roughly 25-day timer wakes, the wall-clock deadline appears to have passed and the callback runs about five elapsed days early. A backward clock correction adds time to the wait. The equivalent change to the wall clock does not affect the single-timer branch.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the remainder is computed from the adjustable wall clock
- confidence: sure

## The vocabulary sweep compares default spellings against a file that already sets a different value
- where: packages/registry/src/testing/sweepCoverage.ts:106 (probe)
- scenario: Sweep a reader that defaults `direction` to `left`, with `base: {direction: 'right'}`, `changes: ['up']`, and `same: ['left']`. The sweep already reads the file without `direction` for its read-key check. It nevertheless compares the explicit default `left` to the base's `right` and faults a correct reader for changing the output. A reader that incorrectly maps explicit `left` to `right` passes that check.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: default samples ignore the available key-omitted reference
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
