## Scene-swap cancellation can delete a node from the replacement scene
- where: packages/text-tools/src/editor/useSceneTextEdit.ts:255 (useSceneTextEditor)
- scenario: With dropEmpty enabled, edit a node in scene A, then replace A with scene B containing a blank unlocked node with the same ID. The scene-swap effect cancels the old edit, whose onEnd calls dropIfEmpty on sceneRef.current, deleting B's node even though it was never edited.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: edit teardown uses the current scene instead of the owning scene
- confidence: sure

## Overflowing text can be selected but cannot be opened at the same point
- where: packages/text-tools/src/editor/textHitAt.ts:76 (textHitAt)
- scenario: Drag a narrow text box, type a longer unwrapped English word, then click its visible letters past the right edge with shape picking enabled. The earlier ruling's pose-box premise no longer holds. scenePointQuery now admits outside points through overflowMeeting and kit:text supplies overflowBounds. A double-click still fails the text editor's strict pose-box check.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: text hit testing omits the painter's overflow reach
- confidence: sure

## Sticky notes with ink set to None regain visible text bars when zoomed out
- where: packages/text-tools/src/node/textLadder.ts:53 (paintGreekText)
- scenario: Set the sticky tool's Ink to None and type into a new note. Its fill is null and the full rung paints no glyph fill. Zoom until the font reaches 3–6 device pixels and the greek rung draws black bars over the paper because it substitutes its default for the resolved null fill.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: default fill and explicit absence of fill are conflated
- confidence: sure

## Greek text drops the first line's indentation
- where: packages/text-tools/src/node/greekLines.ts:67 (wrappedLines)
- scenario: At the greek zoom rung, compare a left-aligned unwrapped line starting with four spaces to the same line without them. Both bars start at the same position and have the same width, even though the leading spaces advance glyph placement in the full rung. This also drops indentation after an explicit newline.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the start-of-line branch discards the leading advance for both wrapped and explicit line starts
- confidence: sure

## Text hit testing can open a child outside its ancestor's clip
- where: packages/text-tools/src/editor/textHitAt.ts:55 (textHitAt)
- scenario: Put a text box in a clipping group so it extends outside the clip, with visible text from another node underneath that extension. At a point over the lower text and in the clipped-out part of the top box, ordinary picking rejects the top child through the ancestor clip, but textHitAt can return it. Double-clicking the visible text can therefore edit the clipped-out child instead.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the text walk checks node boxes without intersecting ancestor clips
- confidence: sure

## Greek text bars remain on the canvas when the editor replaces the text
- where: packages/text-tools/src/editor/editingDrawOne.ts:23 (withoutText)
- scenario: Open an edit through the text tool, then zoom the canvas into the greek rung while keeping the editor open. The stand-in strips text commands, but greek text is emitted as path commands in a group. The canvas continues painting the bars behind the editing overlay.
- evidence: read
- severity: low
- fix: packages/text-tools/src/node/textLadder.ts
- size: design
- cause: the filter identifies text by command kind alone
- confidence: likely

## Clipped glyph strokes still enlarge the painter's drawn bounds
- where: packages/text-tools/src/node/textPainter.ts:175 (TEXT_PAINTER.drawnBounds)
- scenario: Use a clipped text box with no shadow and a thick glyph stroke touching the left edge. paint wraps the text command in a box clip, but drawnBounds outsets the line box past that edge and reports a region no text can paint. Switching Clip on should cap the glyph contribution to drawn bounds at the pose box.
- evidence: read
- severity: low
- fix:
- size: line
- cause: drawn bounds apply stroke expansion without checking overflow mode
- confidence: sure

## The text edit dep documents a double-click binding ID that cannot be tuned
- where: packages/text-tools/src/editor/textEditDep.ts:29 (TextEditDep.textAt)
- scenario: A canvas author uses the documented enterTextEdit.doubleClick ID to tune or disable click-to-edit. The binding is registered as enterTextEditAt.doubleClick, and enterTextEdit has no default binding, so the documented ID does not address click-to-edit.
- evidence: read
- severity: low
- fix: packages/text-tools/src/editor/useSceneTextEdit.ts
- size: line
- cause: documentation still names the selection action
- confidence: sure

## The editor reveals text clipped by an ancestor
- where: packages/text-tools/src/editor/useSceneTextEdit.ts:284 (useSceneTextEditor)
- scenario: Place a text child partly outside its clipping group and double-click one of the glyphs inside the clip. The canvas removes the child's glyphs and the DOM overlay uses the canvas rectangle and the child's own overflow rule. The overlay reveals the part of the line that the group had clipped, including for a child whose own box does not overflow.
- evidence: read
- severity: medium
- fix: packages/text-tools/src/editor/textEditScreenPose.ts
- size: design
- cause: the overlay never receives the rendered ancestor clip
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

<!-- done: 9 findings, files read: 34 -->
