## Baseline measurements leak across documents with different fonts
- where: packages/text-dom/src/overlayBaseline.ts:51 (cssBaseline)
- scenario: Edit text in the main document and then in a same-origin iframe that has a different CSS font face under the same family name, or falls back for that family. Once both document font sets are settled, the second overlay can reuse the first document's baseline and shift vertically by the difference in ascent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: document omitted from baseline cache identity
- confidence: sure

## A carried caret holder loses its marker when the overlay moves
- where: packages/text-dom/src/editOverlay.ts:63 (openEditOverlay)
- scenario: Move an active edit whose last real character is a lone CR and whose caret sits on the extra LF holder after it. The new element gets the children and draft, but the marker in overlayHolder.ts belongs to the old element. A style rewrite through runsToDom before the next edit re-marks the element treats the CR as the start of CRLF, hides it, and loses the break needed to draw the caret on the empty last line.
- evidence: read
- severity: low
- fix: packages/text-dom/src/overlayCarry.ts, packages/text-dom/src/overlayHolder.ts
- size: function
- cause: element-local state omitted from carry
- confidence: sure

## A failed commit can restore a draft after its callback cancelled the edit
- where: packages/text-dom/src/editEnd.ts:55 (commit)
- scenario: A typed onChange callback calls cancelEdit and then throws. Cancellation clears the id, draft and carry, but leaves the session number unchanged. The catch restores the draft or carry and held style into the closed editor. The rollback should run only while the original edit is still live.
- evidence: read
- severity: low
- fix:
- size: line
- cause: rollback checks session without checking the live id
- confidence: sure

## Opening the editor can display a split emoji as two replacement glyphs
- where: packages/text-dom/src/domRuns.ts:84 (runsToDom)
- scenario: Open a node with the French flag split between styles at a surrogate boundary, in the authored-run shape covered by packages/text/src/runs/codePointCuts.test.ts. The canvas rejoins each split pair and takes its style from the high surrogate. The overlay writes each half to a different styled span, so the same text can display unpaired surrogates when the canvas is hidden for editing.
- evidence: read
- severity: low
- fix: packages/text/src/index.ts
- size: function
- cause: overlay serializes authored run boundaries without repairing split surrogate pairs
- confidence: likely

## An opening placement error leaves mounted editor elements behind
- where: packages/text-dom/src/editOverlay.ts:68 (openEditOverlay)
- scenario: A host's getScreenPose or getClipRect throws while opening an edit, for example when its node was removed before the opening effect runs and the callback requires a live node. The selection stylesheet and overlay boxes have already been mounted. Opening throws before it returns the disposer that the hook would register, so the DOM and scroller resources remain attached.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mounts occur before fallible initialization with no rollback
- confidence: sure

## Unregistering a loaded font can leave its baseline cached
- where: packages/text-dom/src/overlayBaseline.ts:35 (baselinesSettled)
- scenario: Edit text using a loaded CSS font, then remove that loaded FontFace from the document's font set and edit the same style again. Removing an already-loaded face need not start or finish a load. With the same CSS family and sizes, the cache returns the old face's baseline even though the browser now draws the fallback.
- evidence: read
- severity: low
- fix:
- size: design
- cause: baseline invalidation only observes font loading events
- confidence: likely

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

<!-- done: 6 findings, files read: 11 -->
