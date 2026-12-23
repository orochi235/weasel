## Swapping scenes during an edit can delete a node in the replacement scene
- where: packages/text-tools/src/editor/useSceneTextEdit.ts:257 (useSceneTextEditor)
- scenario: With dropEmpty enabled, edit an empty text node in one scene and replace the scene prop with a document containing an unlocked blank node with the same ID. The scene-swap effect cancels the old edit, but its end callback applies empty-node cleanup to the replacement scene. The replacement node should survive.
- evidence: read
- severity: medium
- size: function
- cause: edit teardown resolves the current scene instead of the owning scene
- confidence: likely

## Overflowing text can be selected but cannot be opened at the same point
- where: packages/text-tools/src/editor/textHitAt.ts:79 (textHitAt)
- scenario: On a canvas with shape picking, place an unwrapped label in a box narrower than its first line and click the part of that line beyond the box. The earlier ruling's premise has changed at this commit: scenePointQuery now admits points outside the pose through the painter's overflowBounds and silhouette, so the single click selects the label. The double-click still fails the strict pose-box test in textHitAt. It should open the same text with the caret at the clicked glyph.
- evidence: read
- severity: medium
- size: function
- cause: edit hit testing bypasses the overflowing line silhouette
- confidence: sure

## Starting an edit leaves Greek text bars behind the overlay
- where: packages/text-tools/src/editor/editingDrawOne.ts:23 (withoutText)
- scenario: Zoom a sticky note until its 18-unit font projects to roughly 5 device pixels, then open its editor. The Greek rung produces path commands for the lines, so the stand-in keeps the bars under the editable DOM text. The backdrop should remain while the existing line representation is suppressed.
- evidence: read
- severity: medium
- fix: packages/text-tools/src/node/textLadder.ts
- size: design
- cause: glyph suppression recognizes only text commands
- confidence: sure

## Locking a node during editing still permits live draft overrides
- where: packages/text-tools/src/editor/sceneTextDrafts.ts:57 (sceneTextDrafts)
- scenario: Begin editing the source of a text-on-path effect, lock the source through another control, then type again. The commit guard rejects the edit, but every keystroke still updates the scene override and therefore the visible path effect until the session ends. The locked source should stop accepting draft changes as well.
- evidence: read
- severity: medium
- fix: packages/text-tools/src/editor/useSceneTextEdit.ts
- size: function
- cause: lock checked only when opening and committing
- confidence: sure

## Greek text brings back ink explicitly turned off on a sticky note
- where: packages/text-tools/src/node/textLadder.ts:55 (paintGreekText)
- scenario: Set the Sticky tool's Ink option to none and make a note with text. Its fill is explicitly null. When zoomed into the Greek rung the note displays black bars for that invisible text because resolveFill returns null and the fallback substitutes black. The note's paper should remain visible without text marks.
- evidence: read
- severity: low
- size: function
- cause: explicit no-fill is treated as an absent default
- confidence: sure

## Clipped text reports a stroke outside the clip as drawn bounds
- where: packages/text-tools/src/node/textPainter.ts:174 (TEXT_PAINTER.drawnBounds)
- scenario: Put a thick stroke on a text node with Clip on and a left-aligned line touching the left edge. The painter clips the stroke at the pose, while drawnBounds grows the clipped line box to the left by the stroke reach. Readers of drawnBounds receive an area the text cannot paint. A backdrop shadow can extend outside independently.
- evidence: read
- severity: low
- size: line
- cause: stroke reach is added after the bounds are clipped
- confidence: sure

## Plain-text paste drops intentional trailing blank lines
- where: packages/text-tools/src/ingest/textHandler.ts:41 (createTextHandler)
- scenario: Paste a heading followed by two line breaks from a text editor. The handler strips both breaks before measuring and inserting the node. Reopening the node places its end immediately after the heading and the box lacks the blank lines from the clipboard. The plain-text handler should preserve the nonblank payload's line breaks while normalizing their encoding.
- evidence: read
- severity: low
- size: line
- cause: trailing newlines removed unconditionally
- confidence: sure

## Greek lines are clipped horizontally even with visible overflow
- where: packages/text-tools/src/node/textLadder.ts:68 (paintGreekText)
- scenario: Make a left-aligned unwrapped title several times wider than its box with visible overflow, then zoom from glyphs into Greek bars. The full line extends beyond the box, but the bar stops at the inset right edge because the width is capped without consulting overflow. The bar should approximate the full visible line.
- evidence: read
- severity: low
- size: function
- cause: line width is capped at the inset box for every overflow mode
- confidence: sure

## Files read

packages/text-tools/src/actionParamSchema.ts
packages/text-tools/src/actions/editEffectText.ts
packages/text-tools/src/actions/enterTextEdit.ts
packages/text-tools/src/actions/enterTextEditAt.ts
packages/text-tools/src/editor/canvasEditor.tsx
packages/text-tools/src/editor/dropEmpty.ts
packages/text-tools/src/editor/editingDrawOne.ts
packages/text-tools/src/editor/hostTextEditors.ts
packages/text-tools/src/editor/sceneTextDrafts.ts
packages/text-tools/src/editor/textEditDep.ts
packages/text-tools/src/editor/textEditScreenPose.ts
packages/text-tools/src/editor/textEditStub.ts
packages/text-tools/src/editor/textHitAt.ts
packages/text-tools/src/editor/textLayer.ts
packages/text-tools/src/editor/useSceneTextEdit.ts
packages/text-tools/src/featurePresets.ts
packages/text-tools/src/icons.gen.ts
packages/text-tools/src/index.ts
packages/text-tools/src/ingest/textHandler.ts
packages/text-tools/src/node/greekLines.ts
packages/text-tools/src/node/insert.ts
packages/text-tools/src/node/properties.ts
packages/text-tools/src/node/textFrame.ts
packages/text-tools/src/node/textItems.ts
packages/text-tools/src/node/textLadder.ts
packages/text-tools/src/node/textOutline.ts
packages/text-tools/src/node/textPainter.ts
packages/text-tools/src/presets.ts
packages/text-tools/src/testing/openAt.ts
packages/text-tools/src/testing/textPainter.ts
packages/text-tools/src/toolSets.ts
packages/text-tools/src/tools/sticky/stickyNode.ts
packages/text-tools/src/tools/sticky/useStickyTool.ts
packages/text-tools/src/tools/text/useTextTool.ts

<!-- done: 8 findings, files read: 34 -->
