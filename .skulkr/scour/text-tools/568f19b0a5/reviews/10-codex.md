## Swapping scenes during an edit can delete a node in the replacement scene
- where: packages/text-tools/src/editor/useSceneTextEdit.ts:257 (useSceneTextEditor)
- scenario: With dropEmpty enabled, edit a populated label, then replace the scene with one that has a blank label under the same ID. The scene-swap effect cancels the old edit, but onEnd passes the new scene to dropIfEmpty and removes its untouched label. The replacement scene should keep its label.
- evidence: read
- severity: medium
- fix: packages/text-tools/src/editor/sceneTextDrafts.ts
- size: design
- cause: teardown reads latest scene instead of session owner
- confidence: sure

## Pasting text removes intentional trailing line breaks
- where: packages/text-tools/src/ingest/textHandler.ts:41 (createTextHandler)
- scenario: Paste plain text containing "Title\n\n" to leave an empty paragraph below a heading. The node receives "Title" and its box is measured without either line break. The pasted string should retain its trailing paragraphs after newline normalization.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unconditional trailing newline stripping
- confidence: sure

## A double-click can select overflowing text without opening its editor
- where: packages/text-tools/src/editor/textHitAt.ts:76 (textHitAt)
- scenario: With shape picking enabled, make a narrow unwrapped label with visible overflow and double-click a letter well beyond its right edge. The earlier ruling assumed scenePointQuery requires a hit inside the pose box. In this commit its overflowMeeting branch admits that point and TEXT_PAINTER supplies overflowBounds and a silhouette covering the line. The label picks, but textHitAt still rejects the point at the pose edge instead of placing the caret at the clicked letter.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: text editor hit region predates overflow picking
- confidence: sure

## Transparent sticky-note ink becomes visible when zoomed out
- where: packages/text-tools/src/node/textLadder.ts:53 (paintGreekText)
- scenario: Set a sticky tool's Ink option to None and type into a note. Its stored fill is null, so no glyph fill paints at full detail. Zoom out until the Greek rung is active and the text reappears as dark bars. An explicit absence of ink should remain invisible at this zoom.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Greek fill fallback overrides explicit no fill
- confidence: sure

## Greek bars truncate text overflow at the padding edge
- where: packages/text-tools/src/node/textLadder.ts:68 (paintGreekText)
- scenario: Set a sticky note's overflow to visible and enter a long unbroken label that exceeds its inset width. At the Greek rung the bar stops at the inset edge even though the line extends past it at full detail. The bar should approximate the line's full extent and alignment, with clipping applied only when requested and at the outer box.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unconditional inset-width clamp before alignment
- confidence: sure

## Small text leaves its approximation bars behind the edit overlay
- where: packages/text-tools/src/editor/editingDrawOne.ts:19 (withoutText)
- scenario: Zoom a note until the Greek rung draws its lines as path commands, then double-click it. The editor opens and the stand-in strips text commands only, leaving the old bars behind the editable text. Opening the editor should suppress the line representation while keeping the note background.
- evidence: read
- severity: low
- fix: packages/text-tools/src/node/textLadder.ts
- size: design
- cause: stand-in identifies only glyph commands
- confidence: sure

## Clipped text reports stroke bounds beyond its clip
- where: packages/text-tools/src/node/textPainter.ts:175 (TEXT_PAINTER.drawnBounds)
- scenario: Give a clipped text node a thick stroke and a line that extends to the right of its box. The painter clips every stroke at the outer box, but drawnBounds first cuts the line box and then grows it by the stroke reach. The reported right bound includes pixels the clip removed, even with no shadow.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stroke outset applied after clipping
- confidence: sure

## A label's blank space can intercept another label's double-click
- where: packages/text-tools/src/editor/textHitAt.ts:76 (textHitAt)
- scenario: Stack labels so the blank area of the front label's pose overlaps the visible line of a lower label, with silhouette picking enabled. Scene picking finds the lower label because the front label has no line there. textHitAt stops at the front label's pose, and the action opens that label instead of the one the pointer hit.
- evidence: read
- severity: medium
- fix: packages/text-tools/src/actions/enterTextEditAt.ts
- size: design
- cause: independent rectangular editor picking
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
