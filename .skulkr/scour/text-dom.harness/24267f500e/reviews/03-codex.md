## Overlay readiness rejects unused faces in the font stack
- where: packages/text-dom/src/testing/overlayReady.ts:29 (overlayReady)
- scenario: The overlay uses a regular face in a family that also registers a bold face. The load call requests regular and the overlay is ready, but the family-only status scan finds the unused bold face unloaded and throws.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: font status checked by family alone
- confidence: sure

## Overlay readiness loads fonts for a space instead of the edited text
- where: packages/text-dom/src/testing/overlayReady.ts:23 (overlayReady)
- scenario: An overlay containing Japanese text uses a family split by Unicode range. The two-argument form of fonts.load with the overlay text would request the Japanese face. The current call defaults to a space, so the helper can finish the wrong font request and then throw for unloaded family subsets.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: omitted font loading sample text
- confidence: sure

## Harness selection cannot address an empty overlay
- where: packages/text-dom/src/testing/textEditHarness.ts:62 (charPosition)
- scenario: Open an empty edit whose overlay has no text node and select the valid range [0, 0]. The walker returns no position and selectChars throws. placeCaretAtChar silently leaves the old selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no element boundary for empty contents
- confidence: sure

## Harness character offsets omit line breaks represented by DOM elements
- where: packages/text-dom/src/testing/textEditHarness.ts:62 (charPosition)
- scenario: A browser-style overlay containing `a<br>bc` reads as `a\nbc`. Selecting [2, 3] should select b, but the text-only walker selects c because it counts no character for the break. Selecting to the end at offset 4 throws.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: text walker skips structural line breaks
- confidence: sure

## Harness append can edit invisible-to-serialization display text
- where: packages/text-dom/src/testing/textEditHarness.ts:31 (appendChar)
- scenario: A small-caps overlay ends with the stand-in for ẞ drawn as SS. Appending x edits the final display text node, which the source walker skips. The edit commits no appended x.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: last DOM text node treated as last editable source node
- confidence: sure

## Harness typing can delete a selection outside the overlay
- where: packages/text-dom/src/testing/textEditHarness.ts:117 (dispatchBeforeInput)
- scenario: With a plain edit open, move the document selection to another element or clear it, then call dispatchBeforeInput on the overlay. If beforeinput is left to the default, the helper deletes the other element's selection and inserts there, or throws from getRangeAt(0) for an empty selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: default edit assumes the document range exists inside the target
- confidence: sure

## Font readiness uses the wrong document for an iframe-hosted editor
- where: packages/text-dom/src/testing/overlayReady.ts:22 (overlayReady)
- scenario: Pass a host from a same-origin iframe where the editor installs its private face in the iframe's FontFaceSet. The helper loads and checks the outer document's faces. The check can pass with zero matching outer faces while the iframe overlay still uses fallback.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ambient document used for an owner-document resource
- confidence: sure

## Edit options permit a writable session with no text commit destination
- where: packages/text-dom/src/textEditTypes.ts:149 (UseTextEditOptions)
- scenario: Supply the container and three required readers and omit both setText and onChange while wiring up a plain text editor. The configuration typechecks despite the documented requirement. Typing and committing closes the edit, and writeEdit silently drops the new text because its callback is optional.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: required alternative writers are both optional
- confidence: sure

## A commit callback can overwrite the requested caret of the next edit
- where: packages/text-dom/src/useTextEdit.ts:60 (startEdit)
- scenario: Edit A, change it, then call startEdit(B, { caret: 'end' }). A's onChange opens C with the default caret. The outer call continues and opens B, but C's nested start overwrote initialCaretRef, so B selects all and typing replaces its text instead of appending.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: next caret stored before reentrant commit
- confidence: sure

## An explicitly noneditable descendant satisfies the overlay readiness check
- where: packages/text-dom/src/testing/overlayReady.ts:16 (overlayReady)
- scenario: The host already contains a descendant marked contenteditable="false", and the overlay mounts after the helper starts. The initial query returns the noneditable descendant, so the helper can resolve with that element while the actual overlay is still mounting.
- evidence: read
- severity: low
- fix:
- size: line
- cause: selector checks attribute presence instead of editability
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
