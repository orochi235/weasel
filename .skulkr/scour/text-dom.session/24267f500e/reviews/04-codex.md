## A wrapped hard-break placeholder commits as an ordinary line feed
- where: packages/text-dom/src/overlayBreaks.ts:22 (restoreBreak)
- scenario: A run seeded with U+2028 has the DOM stand-in `<span data-break="2028">\n</span>`. If a browser formatting command wraps that text in an inline element inside the stand-in, the placeholder is no longer a direct text child. The recursive read emits a literal LF, so a formatting edit can silently change the source separator from U+2028 to U+000A.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: placeholder substitution only scans direct text children
- confidence: sure

## A visible line break after a block disappears on commit
- where: packages/text-dom/src/domRuns.ts:52 (domToRuns)
- scenario: Native contenteditable markup such as `<div>first</div>second` displays the words on separate lines. For example, a paste that supplies no transferable data is left to the browser. The first block adds no opening break and its exit adds none either, so the draft commits `firstsecond` and the caret at the start of the second line also has no corresponding newline in the model.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/domOffsets.ts, packages/text-dom/src/overlayBreaks.ts, packages/text-dom/src/overlaySmallCaps.ts
- size: design
- cause: block boundaries are only recognized on entry
- confidence: sure

## Offset reading skips the first child of an iframe overlay
- where: packages/text-dom/src/domOffsets.ts:30 (overlayPieces)
- scenario: Code in a parent window calls the exported serializers on an iframe-owned element containing an iframe-created `<span>abc</span>`. The run reader descends by node type and returns three characters. The offset walker rejects the span using the parent window's Element constructor, so asking it for character 3 returns the start of the overlay.
- evidence: read
- severity: low
- fix: packages/text-dom/src/overlayBreaks.ts, packages/text-dom/src/runStyle.ts
- size: function
- cause: realm-specific instanceof check
- confidence: sure

## A canceled draft is restored when the same node reopens in a different container in one render
- where: packages/text-dom/src/overlayCarry.ts:49 (stashCarry)
- scenario: Edit A, type an unsaved suffix, then in one batched update call `cancelEdit()`, call `startEdit('A')`, and replace the container. Cleanup of the old session sees the same current id and a different container and stashes its closed-over draft. The new session takes that carry and restores the canceled suffix, selection, and undo history.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/useTextEdit.ts
- size: function
- cause: carry identifies the node without identifying the session
- confidence: sure

## Opening a new edit from a commit callback immediately closes it
- where: packages/text-dom/src/editEnd.ts:41 (useEditEnd)
- scenario: A host's `onChange` writes the current field and calls `startEdit('next')` to advance to another field. The nested start sees the old live id and calls commit, which finds the draft already cleared and closes the old session. The nested start then opens the next session, but the outer commit resumes and sets the editing id to null, producing a start/end pair for the next field without opening its overlay.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unconditional close after a synchronous host callback
- confidence: sure

## A failed host write makes the current edit impossible to retry
- where: packages/text-dom/src/editEnd.ts:38 (useEditEnd)
- scenario: A caller validates an edit in `onChange` and throws on its first commit attempt. The overlay remains mounted with the live id because the final close was skipped, but its draft has already been cleared. Even if the user corrects the text or the host recovers, the next commit finds no draft and closes without writing. A commit while the container is absent also consumes the only carried copy before invoking the host.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: draft and carry are consumed before the write succeeds
- confidence: sure

## Baseline cache survives a change of font file under the same CSS family
- where: packages/text-dom/src/overlayBaseline.ts:33 (cssBaseline)
- scenario: Open an edit after an outline face loads, then replace that registered face with a newer font file with different ascent/descent under the same family, weight, and style. The registry replaces the browser font under the same private CSS name. The canvas baseline is recalculated but the CSS side keeps returning the earlier cached number, even after the new face settles, so placement is vertically off until the cache happens to clear.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: baseline cache key omits font generation
- confidence: sure

## A block inside a break stand-in changes length depending on the reader
- where: packages/text-dom/src/domRuns.ts:48 (domToRuns)
- scenario: If an edit leaves DOM `a<span data-break="2028"><div>b</div></span>`, the offset walker counts three characters and `sourceText` returns `a\nb`. The run reader calls `restoreBreak` without preceding text, so the nested block thinks it opens the text and the commit reads just `ab`. The caret at the start of `b` then addresses the wrong offset for run operations.
- evidence: read
- severity: low
- fix:
- size: function
- cause: preceding text omitted when restoring a stand-in
- confidence: sure

## An empty contenteditable block adds an extra blank line
- where: packages/text-dom/src/domRuns.ts:43 (domToRuns)
- scenario: In `<div>one</div><div><br></div><div>two</div>` the middle block uses its sole BR to hold an empty line open for the caret. The serializer emits a newline for entering the middle block, another for its placeholder BR, and a third for entering the last block. The commit changes one blank line into two. A trailing caret-holder trim cannot remove an interior newline.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/domOffsets.ts, packages/text-dom/src/overlayBreaks.ts, packages/text-dom/src/overlaySmallCaps.ts
- size: design
- cause: placeholder BR and structural boundaries both count as content
- confidence: sure

## A blur from the old overlay can close the newly started edit
- where: packages/text-dom/src/editEnd.ts:39 (useEditEnd)
- scenario: Start editing B while A's overlay has focus. B's synchronous `onStart` focuses a host control outside the editor. Before React replaces A's overlay, A's blur listener calls commit. It sees B as the live id and no draft yet, so it calls `setEditingId(null)` and B never opens. The blur belongs to A, which already ended.
- evidence: read
- severity: medium
- fix: packages/text-dom/src/useTextEdit.ts, packages/text-dom/src/overlayListeners.ts
- size: function
- cause: an overlay listener commits the current session without checking its owner
- confidence: sure

## An inherited font family can display the wrong face for a styled run
- where: packages/text-dom/src/domRuns.ts:118 (runsToDom)
- scenario: Register only the regular outline face for a custom node family, enable substitution, and provide a default family with an italic outline face. A run with `italic: true` and no own family resolves to the default italic family on the canvas. The DOM writer only maps CSS families for runs that author one, so that run keeps the root's private regular family and the browser synthesizes italics from the wrong file.
- evidence: read
- severity: low
- fix: packages/text-dom/src/runStyle.ts
- size: function
- cause: CSS family mapping is gated on an authored family override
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

<!-- done: 11 findings, files read: 11 -->
