## Swapping scenes during an edit can delete text from the replacement scene
- where: packages/text-tools/src/editor/useSceneTextEdit.ts:257 (useSceneTextEditor)
- scenario: With dropEmpty enabled, start editing node A and replace the scene with another containing a blank node A. The scene-swap effect cancels the edit, but its end callback calls dropIfEmpty on the replacement scene and deletes that scene's node. Cancellation should leave the replacement scene untouched.
- evidence: read
- severity: medium
- fix: packages/text-tools/src/editor/useSceneTextEdit.ts
- size: function
- cause: edit teardown uses the current scene
- confidence: sure

## Visible overflow can be selected but cannot open text editing
- where: packages/text-tools/src/editor/textHitAt.ts:79 (textHitAt)
- scenario: With shape picking enabled, put a long unwrapped label in a narrow box and double-click an overflowing letter. The earlier ruling no longer holds at this commit. scenePointQuery now calls overflowMeeting when the pose-box test fails and admits overflowing text through its silhouette. textHitAt still rejects the same point at the pose-box check, so the selectable letter cannot open the editor.
- evidence: read
- severity: medium
- fix: packages/text-tools/src/editor/textHitAt.ts
- size: function
- cause: text edit hit testing omits overflow geometry
- confidence: sure

## Blank space in an upper text box captures edits meant for lower text
- where: packages/text-tools/src/editor/textHitAt.ts:79 (textHitAt)
- scenario: With shape picking enabled, overlap a short label in a large transparent box with a second label below it in the render order. Double-click the lower label where the upper box contains no line. The canvas body hit is the lower label, but the edit search accepts the upper label's full box and opens the wrong node.
- evidence: read
- severity: medium
- fix: packages/text-tools/src/editor/textHitAt.ts, packages/text-tools/src/actions/enterTextEditAt.ts
- size: function
- cause: edit target is independently resolved using box containment
- confidence: sure

## Greek text bars stop at the inner box even when overflow is visible
- where: packages/text-tools/src/node/textLadder.ts:68 (paintGreekText)
- scenario: Zoom out on an unwrapped long line in a narrow label until it reaches the Greek rung. Its bar is always capped at the inset width, so visible overflow disappears and center or right alignment anchors the shortened width. The bar should approximate the entire visible line.
- evidence: read
- severity: low
- fix: packages/text-tools/src/node/textLadder.ts
- size: function
- cause: unconditional width clamp before alignment
- confidence: sure

## Relative SVG run sizes can make readable text disappear when zoomed out
- where: packages/text-tools/src/node/textLadder.ts:31 (textFontSizeOf)
- scenario: Import text at size 16 with a tspan at 400%. The SVG parser represents percentage sizes with fontScale, and resolveRuns draws the span at size 64. At a device scale of 0.15 the span would be 9.6 pixels, but the ladder measures the whole label at 2.4 pixels and selects the backdrop rung, which draws no text.
- evidence: read
- severity: medium
- fix: packages/text-tools/src/node/textLadder.ts, packages/text-tools/src/node/greekLines.ts
- size: function
- cause: rung sizing ignores relative run font size
- confidence: sure

## Hiding a node leaves its active overlay visible and writable
- where: packages/text-tools/src/editor/useSceneTextEdit.ts:276 (useSceneTextEditor)
- scenario: Start editing a visible label, then hide it through the scene while the overlay remains focused. Pose projection still finds the stored node through shownLookup and provides an overlay frame, and onChange accepts a commit because it checks only existence and lock state. Hiding the label should hide its text and stop the active overlay from taking further edits.
- evidence: read
- severity: medium
- fix: packages/text-tools/src/editor/useSceneTextEdit.ts
- size: function
- cause: active edit never rechecks visibility
- confidence: likely

## The documented double-click binding ID does not address the actual binding
- where: packages/text-tools/src/editor/useSceneTextEdit.ts:173 (useSceneTextEdit)
- scenario: A host uses the documented enterTextEdit.doubleClick ID to tune the double-click that opens its editor. The registered ID is enterTextEditAt.doubleClick, so the setting misses the binding. The dep documentation repeats the same incorrect ID.
- evidence: read
- severity: low
- fix: packages/text-tools/src/editor/useSceneTextEdit.ts, packages/text-tools/src/editor/textEditDep.ts
- size: line
- cause: stale binding ID in public documentation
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

<!-- done: 7 findings, files read: 34 -->
