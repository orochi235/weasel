## Optional own keys incorrectly narrow the probe on a miss
- where: packages/registry/src/getOwn.ts:32 (hasOwnKey)
- scenario: Give the helper a table typed `{ compact?: true }` whose optional field is absent and a probe typed `'compact' | 'expanded'`. The false branch tells TypeScript that the probe is `'expanded'`, even when the probe is `'compact'`. A caller can use that narrowing to index an expanded-only table and receive undefined. This is an absent declared property, independent of the ruled-out case of undeclared extra properties.
- evidence: read
- severity: medium
- fix: packages/registry/src/getOwn.test.ts
- size: design
- cause: the predicate excludes optional keys on a miss
- confidence: sure

## A matches-by-rule lookup narrows explicitly typed readable keys to never
- where: packages/registry/src/coverage.ts:202 (readsKey)
- scenario: Define `const rules: Record<string, KeyRule> = { label: 'read' }` and pass `vocabulary(rules)` and `'label'` to `readsKey`. It returns true, but `ReadKey<typeof rules>` is never because `KeyRule extends 'read'` is false. A caller accepting a vocabulary built from a dynamic table gets an impossible true branch, and the corresponding bag has no callable keys.
- evidence: read
- severity: low
- fix: packages/registry/src/coverage.test.ts
- size: design
- cause: read-key inference requires a statically guaranteed literal rule even for the runtime predicate
- confidence: sure

## An older parent subscriber can see a stale child entry during takeover
- where: packages/registry/src/extensionEntries.ts:15 (merged)
- scenario: A child compares objects by id and holds a parent's x with object A. Release the parent registration so the child temporarily copies A. In the same tick register equivalent object B in the parent, and have an earlier parent listener immediately release x by clearing the parent. The write watcher has already updated the lean to B. In the nested clear notification, an earlier parent listener sees B from child.get and child.own.entries, but child.entries includes the stale copied A. The later settlement rewrites the copy.
- evidence: read
- severity: medium
- fix: packages/registry/src/extensionRegistry.test.ts
- size: function
- cause: merged entries prefer a stored takeover copy without checking its identity
- confidence: sure

## Reading a child's own entries can retain released values indefinitely
- where: packages/registry/src/extensionEntries.ts:85 (createOwnReflection)
- scenario: Read own.entries on a child registry with local extensions, discard the snapshot, and clear the child after closing the inspector that read it. With no own-reflection listeners and no more reads, the reflection's current array still strongly holds every extension cleared while the child stays alive. Releasing registrations and dropping the public snapshot should free those values.
- evidence: read
- severity: medium
- fix: packages/registry/src/extensionRegistry.test.ts
- size: design
- cause: a strong snapshot survives writes until the next lazy refresh
- confidence: sure

## The vocabulary sweep compares unset-equivalent samples with the explicit base value
- where: packages/registry/src/testing/sweepCoverage.ts:108 (probe)
- scenario: Declare stroke as read, use a base with stroke black, and give the sample changes of red and same of the empty string. If the reader maps a missing or empty stroke to the same default and reads explicit black as black, the correct empty value is reported as changing the output. The sweep already reads the file with stroke removed, but uses that result only for changes.
- evidence: read
- severity: low
- fix: packages/registry/src/testing/sweepCoverage.test.ts
- size: function
- cause: the same-sample loop ignores the unset reference
- confidence: sure

## Coverage sweeps can throw while formatting valid sample values
- where: packages/registry/src/testing/sweepCoverage.ts:34 (show)
- scenario: Sweep a writer for a field typed bigint with a sample of 2n. Even if the writer converts it to a string and changes the output correctly, the sweep eagerly calls JSON.stringify on the sample and throws before checking the rule. The sample type also permits cyclic objects, with the same result.
- evidence: read
- severity: low
- fix: packages/registry/src/testing/sweepCoverage.test.ts
- size: function
- cause: diagnostic rendering assumes every typed sample is JSON-serializable
- confidence: sure

## The vocabulary sweep accepts a warning that names a different key
- where: packages/registry/src/testing/sweepCoverage.ts:226 (sweepVocabulary)
- scenario: Configure the supported explicit stray key as `app`. A reader that silently drops that key but adds the warning `Unsupported appearance.` when it is present passes the sweep. The substring check finds `app` inside `appearance` even though the required warning naming the undeclared key never appears.
- evidence: read
- severity: low
- fix: packages/registry/src/testing/sweepCoverage.test.ts
- size: design
- cause: substring matching does not establish that the warning names the tested key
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
