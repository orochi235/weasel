## Overlay readiness rejects unused faces in the same family
- where: packages/text-dom/src/testing/overlayReady.ts:27 (overlayReady)
- scenario: A browser test opens regular text in a family whose regular and bold faces are registered. Loading the regular face succeeds, but the unused bold face can remain unloaded. The family-only status check throws despite the edit being ready.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: family-wide check after a face-specific load
- confidence: sure

## Caret helpers skip line breaks produced by the editable DOM
- where: packages/text-dom/src/testing/textEditHarness.ts:62 (charPosition)
- scenario: With editable HTML `a<br>b`, the editor reads three characters. Selecting offsets 2 through 3 to select the second line instead computes the end as null and throws. Block boundaries have the same issue because the helper counts only text nodes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: independent offset walk omits structural breaks
- confidence: sure

## Appending to transformed text changes only the stand-in's display
- where: packages/text-dom/src/testing/textEditHarness.ts:31 (appendChar)
- scenario: Append an exclamation mark to rich text ending in the small-caps sharp-S stand-in. The last text node belongs to its displayed replacement. The overlay's source walk reads only the stand-in's first child, so the appended character disappears from the draft and commit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: append targets display text rather than an editable boundary
- confidence: sure

## Selecting the empty range in an empty overlay can throw
- where: packages/text-dom/src/testing/textEditHarness.ts:80 (selectChars)
- scenario: Select offsets 0 through 0 after deleting all editable contents so the overlay has no text node. The helper dereferences a null position even though offset zero is the valid caret position. placeCaretAtChar also silently fails to place that caret.
- evidence: read
- severity: low
- fix:
- size: function
- cause: offset lookup requires a text node
- confidence: sure

## Overlay readiness can finish while a rich run's face is still loading
- where: packages/text-dom/src/testing/overlayReady.ts:22 (overlayReady)
- scenario: Edit regular text with a run using a different family, such as a math character in a custom face. The helper loads the root face and checks only the root family. If the run face has not yet joined that font set, its pending load is invisible to every check and the test can measure fallback metrics.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: readiness samples only the root font
- confidence: likely

## Overlay test helpers use the outer document for iframe edits
- where: packages/text-dom/src/testing/textEditHarness.ts:81 (selectChars), packages/text-dom/src/testing/textEditHarness.ts:109 (placeCaretAtChar), packages/text-dom/src/testing/textEditHarness.ts:125 (dispatchBeforeInput)
- scenario: Use the helpers on a same-origin iframe overlay like the one in ownDocument.test.ts. Caret and selection writes go to the parent window, leaving the iframe selection unchanged. Synthetic default typing then either throws because the parent selection has no range or modifies the parent range.
- evidence: read
- severity: low
- fix:
- size: function
- cause: global selection instead of the overlay's document selection
- confidence: sure

## Overlay readiness checks the parent font set for iframe edits
- where: packages/text-dom/src/testing/overlayReady.ts:23 (overlayReady)
- scenario: A same-origin iframe hosts an edit and declares its own CSS face. The helper asks the parent font set to load the iframe's computed family. The parent can return no matching faces and pass every subsequent check while the iframe is still using fallback metrics.
- evidence: read
- severity: low
- fix:
- size: function
- cause: global font set instead of the host's font set
- confidence: sure

## The subscript shortcut misses the French AZERTY minus key
- where: packages/text-dom/src/styleShortcuts.ts:38 (toggleForKey)
- scenario: On standard French AZERTY, the key that types minus without Shift types 6 with Shift. Ctrl+Shift on that key reports `6`, so the US-only reverse map and matchKeyEvent both miss the documented unshifted minus shortcut.
- evidence: read
- severity: low
- fix:
- size: design
- cause: fixed US shifted punctuation map
- confidence: sure

## The options type permits editable sessions with no text commit callback
- where: packages/text-dom/src/textEditTypes.ts:149 (UseTextEditOptions)
- scenario: A caller builds a rich editor with getRuns and setRuns and omits setText and onChange. The options typechecks despite the documented requirement. The user edits a plain node with no runs and presses Enter. The overlay closes without any callback writing the changed text.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: conditional callback requirement represented by independent optional fields
- confidence: sure

## External style changes can make the overlay disagree with its own controls
- where: packages/text-dom/src/useTextEdit.ts:85 (useTextEdit)
- scenario: While an edit remains open, a host updates the node fill or font family and rerenders with getPaint or getStyle returning the new value. effectiveStyle reads that value in render, but the overlay keeps the resolved base installed at opening. The controls show the new appearance while the text being edited still displays the old appearance.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overlay typography and controls read different snapshots
- confidence: sure

## Files read

packages/text-dom/src/styleShortcuts.ts
packages/text-dom/src/testing/baselineDrop.ts
packages/text-dom/src/testing/overlayDirection.ts
packages/text-dom/src/testing/overlayReady.ts
packages/text-dom/src/testing/textEditHarness.ts
packages/text-dom/src/textEditTypes.ts
packages/text-dom/src/useTextEdit.ts

<!-- done: 10 findings, files read: 7 -->
