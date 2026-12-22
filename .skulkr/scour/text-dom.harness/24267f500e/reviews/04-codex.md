## Appending a character can edit the display copy instead of the source
- where: packages/text-dom/src/testing/textEditHarness.ts:31 (appendChar)
- scenario: Append an exclamation mark to an overlay ending in a small-caps stand-in for a character with a case expansion. The last DOM text node belongs to the display copy, which the source walk skips, so the helper can leave the committed text unchanged instead of appending the exclamation mark.
- evidence: read
- severity: low
- fix:
- size: function
- cause: raw text walker includes noneditable display text
- confidence: sure

## Harness selections drift after a browser-inserted line break
- where: packages/text-dom/src/testing/textEditHarness.ts:62 (charPosition)
- scenario: In an overlay containing `a<br>b`, selecting offsets 2 through 3 should select b, since the source is `a\nb`. The walker skips the break, resolves offset 2 to the end of b, and returns null at 3, which selectChars dereferences. Block-generated newlines likewise consume source offsets that this walker skips.
- evidence: read
- severity: low
- fix:
- size: function
- cause: selection helper uses a different line-break model than the editor
- confidence: sure

## Overlay readiness rejects unused variants of the active font family
- where: packages/text-dom/src/testing/overlayReady.ts:27 (overlayReady)
- scenario: Register regular and bold faces from the same family, then open an overlay containing only regular text. Loading the computed regular font succeeds, but an unused, unloaded bold face triggers the final error solely because it shares the family name.
- evidence: read
- severity: low
- fix:
- size: function
- cause: readiness check matches family without matching face descriptors
- confidence: sure

## Shifted punctuation shortcuts fail on French AZERTY
- where: packages/text-dom/src/styleShortcuts.ts:36 (toggleForKey)
- scenario: Press Ctrl+Shift on the key that produces a minus without Shift on a standard French AZERTY layout. The shifted key is `6`, so neither UNSHIFT nor matchKeyEvent matches the subscript entry, despite the documented matching on the unshifted character.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: shifted-key translation assumes US punctuation
- confidence: sure

## The options type permits an editor that silently drops every text commit
- where: packages/text-dom/src/textEditTypes.ts:149 (UseTextEditOptions)
- scenario: Supply the documented read options and omit both setText and onChange while wiring a new editor. The options type accepts it, and typing then pressing Enter closes the edit without saving the changed text. The documented requirement that one writer be supplied should be enforced by the type.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: independent optional fields model a required choice
- confidence: sure

## Switching edits can use the caret options of a different session
- where: packages/text-dom/src/useTextEdit.ts:59 (startEdit)
- scenario: While A has changes, request B with caret 'end'. A's onChange synchronously opens C with caret 'all', a reentrant opening supported by the commit helper. C overwrites the shared caret ref after B writes it, then the outer call selects B as the live edit. B opens with all its text selected, so the user's next keystroke can replace B's text instead of appending.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: opening caret is published before running the previous session's callbacks
- confidence: sure

## Moving an active overlay loses its caret-holder marker
- where: packages/text-dom/src/useTextEdit.ts:90 (useTextEdit)
- scenario: Type a trailing hard break that needs a separate caret-holder newline, then move the editing container. The new overlay gets the old children and draft, but the holder marker is a WeakSet entry for the old element. Caret-offset and DOM-writing code can read the last newline as source text before another edit restores the marker. Reseeding the carried holder also still marks the original overlay through its closure.
- evidence: read
- severity: low
- fix: packages/text-dom/src/editOverlay.ts, packages/text-dom/src/overlaySeed.ts
- size: design
- cause: session draft and element-local holder state are transferred separately
- confidence: sure

## Files read

packages/text-dom/src/styleShortcuts.ts
packages/text-dom/src/testing/baselineDrop.ts
packages/text-dom/src/testing/overlayDirection.ts
packages/text-dom/src/testing/overlayReady.ts
packages/text-dom/src/testing/textEditHarness.ts
packages/text-dom/src/textEditTypes.ts
packages/text-dom/src/useTextEdit.ts

<!-- done: 7 findings, files read: 7 -->
