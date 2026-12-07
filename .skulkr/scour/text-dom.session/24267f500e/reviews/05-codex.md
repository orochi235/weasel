## A native empty block between two lines is serialized as two blank lines
- where: packages/text-dom/src/domRuns.ts:43 (domToRuns)
- scenario: Native contenteditable markup `hello<div><br></div><div>world</div>` displays one empty line between the words. Both block openings and the empty block's BR contribute a newline, so the readback is `hello\n\n\nworld`. Trailing caret-holder trimming leaves the extra interior newline intact.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/domOffsets.ts, packages/text-dom/src/overlayBreaks.ts, packages/text-dom/src/overlaySmallCaps.ts
- size: function
- cause: placeholder BR counted as a content break
- confidence: sure

## Caret offsets skip wrapped text in an iframe document
- where: packages/text-dom/src/domOffsets.ts:30 (overlayPieces)
- scenario: A consumer calls the offset helpers on an editable element in a same-origin iframe, with an iframe-created span wrapping the text `hello`. The iframe span fails the outer realm's Element check, so offset 3 maps to the overlay start even though domToRuns reads all five characters by node type.
- evidence: read
- severity: low
- size: line
- cause: realm-specific element check
- confidence: sure

## Commit closes an edit opened by its own change callback
- where: packages/text-dom/src/editEnd.ts:42 (useEditEnd)
- scenario: A host commits changed text in node A and its onChange calls startEdit(B) to advance to the next field. The nested commit sees the cleared draft and closes A, then startEdit opens B. The outer commit resumes and sets the editing id to null, immediately ending B before its overlay mounts.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/editSession.ts, packages/text-dom/src/useTextEdit.ts
- size: function
- cause: unconditional session closure after a host callback
- confidence: sure

## Canceling and reopening a node can restore the canceled draft during a container move
- where: packages/text-dom/src/overlayCarry.ts:49 (stashCarry)
- scenario: With unsaved text in A, a host batches cancelEdit(), startEdit(A), and a switch to a new container. The old overlay cleanup sees A as the committed editing id and a changed container, so it stashes the canceled DOM, draft, and undo history. The new session takes that carry instead of seeding from the saved node.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/useTextEdit.ts
- size: function
- cause: carry identifies the node without the editing session
- confidence: sure

## A run with its own font size loses its explicit baseline shift in the overlay
- where: packages/text-dom/src/domRuns.ts:143 (runsToDom)
- scenario: A run with fontSize 24 and baselineShift 0.25 under a 20-unit node is raised 5 units by resolveRuns. runsToDom calls writeRise, which leaves vertical-align unset for an absolute size without a script, so the editable run sits on the unshifted baseline. With a script it substitutes the browser's keyword and ignores the explicit rise, including zero.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/runStyle.ts, packages/text-dom/src/overlayPlace.ts
- size: function
- cause: baseline shift has no CSS conversion for absolute run sizes
- confidence: sure

## A nested percentage font size inherits an absolute override that defeats it
- where: packages/text-dom/src/domRuns.ts:55 (domToRuns)
- scenario: Reading `<span style="font-size:24px">a<span style="font-size:50%">b</span></span>` yields b with fontSize 24 and fontScale 0.5. The DOM draws b at 12px, but the canvas resolves the carried absolute override first and draws b at 24. Two nested percentage sizes likewise replace the outer factor instead of multiplying it.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/runStyle.ts
- size: function
- cause: CSS relative font sizes treated as independent node-relative overrides
- confidence: sure

## A block followed by inline text loses its closing line boundary
- where: packages/text-dom/src/domRuns.ts:52 (domToRuns)
- scenario: Reading `<div>first</div>second` from a contenteditable overlay produces `firstsecond` although the block displays on its own line. The offset walkers likewise give the start of `second` offset 5 instead of 6.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/domOffsets.ts, packages/text-dom/src/overlayBreaks.ts, packages/text-dom/src/overlaySmallCaps.ts
- size: function
- cause: only opening block boundaries are emitted
- confidence: sure

## Wrapping a hard-break placeholder in inline markup changes the original break
- where: packages/text-dom/src/overlayBreaks.ts:21 (restoreBreak)
- scenario: An editable run begins with a U+2028 encoded as a data-break span with one LF. If inline formatting wraps that LF in a bold span inside the stand-in, readback emits a plain LF because the substitution searches only direct text children. It loses the source separator even though the original placeholder is still present.
- evidence: read
- severity: low
- fix: packages/text-dom/src/domRuns.ts, packages/text-dom/src/overlaySmallCaps.ts
- size: function
- cause: placeholder search skips descendant text
- confidence: sure

## A block inside a break stand-in shifts DOM offsets away from saved text
- where: packages/text-dom/src/domRuns.ts:48 (domToRuns)
- scenario: For `a<span data-break="2028"><div>x</div></span>b` after the original placeholder was replaced, domToRuns passes no preceding text to restoreBreak and reads `axb`. The offset walker and sourceText both see the preceding a and count the DIV opening, placing b at offset 3 although it starts at offset 2 in the saved text.
- evidence: read
- severity: low
- size: function
- cause: stand-in read starts with an empty block context
- confidence: sure

## Baseline correction reuses stale CSS metrics after a face is replaced
- where: packages/text-dom/src/overlayBaseline.ts:33 (cssBaseline)
- scenario: Open an overlay to cache the baseline of a loaded outline font, replace that registration with a font file under the same family, weight, and style, then open an edit at the same size. The DOM face loader keeps the private CSS family name. The baseline cache keeps returning the old face's measurement after the replacement loads while the canvas side measures the current layout.
- evidence: read
- severity: low
- fix: packages/font/src/domFace.ts
- size: design
- cause: baseline key omits face identity and load generation
- confidence: likely

## Moving a clipped edit to another container resets its scroll position
- where: packages/text-dom/src/overlayCarry.ts:54 (stashCarry)
- scenario: Scroll a long clipped text edit away from its initial alignment and move the open editor into another container. The text and selection carry over, but the fresh scroll controller starts at the alignment base with its caret reveal disarmed. The restored caret can remain on an offscreen line until the user interacts again.
- evidence: read
- severity: low
- fix: packages/text-dom/src/useTextEdit.ts, packages/text-dom/src/editOverlay.ts, packages/text-dom/src/overlayScroll.ts
- size: design
- cause: carry omits the live scroll offset
- confidence: sure

## Pending font loads retain closed overlays past their hold timeout
- where: packages/text-dom/src/editOverlay.ts:83 (openEditOverlay)
- scenario: Repeatedly open and close edits while the same registered face is waiting on a stalled font source. The face registry keeps the pending promise alive. Each opening attaches a release callback that captures its overlay and placement state. Timing out or removing the editor cancels the timer and disables the callback's work, but leaves the callback and detached overlay reachable until the font settles.
- evidence: read
- severity: low
- size: function
- cause: pending promise retains the mounted overlay callback
- confidence: sure

## Run font scaling compounds the node's script factor
- where: packages/text-dom/src/domRuns.ts:116 (runsToDom)
- scenario: Edit a 20-unit superscript node with a run whose fontScale is 0.5. Canvas layout chooses the explicit 0.5 in place of the script size and draws the run at 10 units. The overlay sets the root to the script size and the span to 50% of that already reduced size, so the same run shrinks again.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/overlayPlace.ts
- size: function
- cause: run percentage uses the scripted CSS size as its base
- confidence: sure

## Solid run paints ignore their opacity in the editable preview
- where: packages/text-dom/src/domRuns.ts:123 (runsToDom)
- scenario: A run with a solid red paint at opacity 0.25 renders at quarter opacity on the canvas. The edit span applies the color as opaque red. The serialized data attribute preserves the opacity on commit, so the run changes appearance again when edit mode closes.
- evidence: read
- severity: low
- size: function
- cause: CSS preview extracts the solid color without its alpha multiplier
- confidence: sure

## Files read

packages/text-dom/src/armedStyle.ts
packages/text-dom/src/domOffsets.ts
packages/text-dom/src/domRuns.ts
packages/text-dom/src/editEnd.ts
packages/text-dom/src/editOverlay.ts
packages/text-dom/src/editSession.ts
packages/text-dom/src/heldNodeStyle.ts
packages/text-dom/src/index.ts
packages/text-dom/src/overlayBaseline.ts
packages/text-dom/src/overlayBreaks.ts
packages/text-dom/src/overlayCarry.ts

<!-- done: 14 findings, files read: 11 -->
