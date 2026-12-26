## Valid XML containing an XHTML parsererror element is rejected
- where: packages/registry/src/xmlParseError.ts:9 (xmlParseError)
- scenario: Import a well-formed SVG with an XHTML `parsererror` element inside `foreignObject`. The namespace-wide scan returns that content element as the parser diagnostic and the SVG reader rejects the document. A valid document's content should survive the parse check.
- evidence: read
- severity: low
- size: design
- cause: namespace membership used as proof of parser origin
- confidence: sure

## Releasing and reacquiring a hold through a parent can move its id in the same tick
- where: packages/registry/src/extensionRegistry.ts:232 (release handler)
- scenario: Register child x, then parent y and parent x with the same value as child x. Release child x and register it again immediately, converting it to a hold through the parent that preserves its original place before y. After the original local place expires at the microtask checkpoint, release and re-register the hold synchronously. The child now lists y before x because dropping the lean discards its earlier place. The same-tick replacement should preserve x's place just as it does for a local registration.
- evidence: read
- severity: medium
- size: design
- cause: order reservations cover local registrations only
- confidence: sure

## Looking up a foreign parent's replacement can leave the displaced hold alive
- where: packages/registry/src/extensionRegistry.ts:180 (createAnswers.get)
- scenario: Use the forwarding parent wrapper from the registry tests, which supplies no internal watch. Register parent x = old and have the child hold it. In a parent listener subscribed before the child hold, respond to x = new by reading child.get('x'), which returns new, then removing new synchronously. The nested notification sees x absent and lets the child take over old. Reading new should have displaced old, even though the foreign parent could not notify the child before its earlier listener ran.
- evidence: read
- severity: low
- size: function
- cause: lookup returns the replacement without checking the hold
- confidence: sure

## Cached coverage rules can report a loss after a rule changes to kept
- where: packages/registry/src/coverage.ts:55 (lostRulesOf)
- scenario: A codec configuring its field table declares a mutable field with type FieldRule<number, Item>. It first sets the field's rule to { lost: 'Padding was dropped.' } and calls lossesOf, then switches it to 'kept' and calls lossesOf on the same table and item. The original warning still comes back. The argument accepts the mutable table and the API does not specify a one-time snapshot of its rules.
- evidence: read
- severity: low
- size: design
- cause: rule index cached by table identity alone
- confidence: sure

## A vocabulary can classify a key as both readable and reportable after a rule change
- where: packages/registry/src/coverage.ts:148 (vocabularyWarning)
- scenario: A codec builds a vocabulary from a mutable table with a color rule typed KeyRule, initially 'read'. It changes color to { lost: 'Color was dropped.' }. readsKey now returns false, but bagOf silently drops the field because color remains in the precomputed silent set. Both paths should use the same rules.
- evidence: read
- severity: low
- size: design
- cause: live rules combined with a static silent index
- confidence: sure

## Unknown-key coverage can pass on a warning that never names the injected key
- where: packages/registry/src/testing/sweepCoverage.ts:154 (sweepVocabulary)
- scenario: Sweep a reader with a valid vocabulary and a baseline warning such as 'Imported using other defaults.' The vocabulary skips the first two stray candidates, so the probe injects 'other'. A reader that silently drops it still passes, since the unchanged baseline warning contains the word. The probe should require a warning attributable to the injected key.
- evidence: read
- severity: low
- size: function
- cause: substring matched without comparing baseline diagnostics
- confidence: sure

## SVG CSS string recovery retains a backslash at end of input
- where: packages/registry/src/cssString.ts:14 (cssUnescape)
- scenario: An SVG stylesheet being edited ends midway through a quoted CSS string, immediately after a backslash. The SVG tokenizer's stringToken recovers a string at end of input and gives its contents to cssUnescape. The decoder leaves the final backslash in the string value, while CSS string recovery consumes it without appending a character.
- evidence: read
- severity: low
- fix: packages/svg/src/cssTokens.ts
- size: function
- cause: no end-of-input branch for a string escape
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
