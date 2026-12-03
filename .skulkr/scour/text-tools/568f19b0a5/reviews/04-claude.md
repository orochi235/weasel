# Findings: text-tools

## A text node's `none` rung draws nothing, so a sticky note's paper, edge and shadow vanish when zoomed out
- where: packages/text-tools/src/node/textLadder.ts:83 (TEXT_LADDER)
- scenario: Create a whiteboard sticky note, which is 160×160 world units with an 18-unit font, and zoom out until the font falls below 3 device px (about 0.11× zoom once hysteresis applies, lower still at DPR 1). `sizeOf` measures only the font size, so the node drops to the `none` rung, which draws nothing (`textLadder.test.ts:30` expects `kinds: []`). The note's yellow box, still about 18 px on screen, disappears even though it is selectable and pickable. Commit 8ef70ddc27 made the `greek` rung draw `textBackdropOf`, so the backdrop is meant to outlive the glyphs. The `none` rung should still draw `textBackdropOf(d, pose)` and leave out only the lines.
- evidence: read (ladder.ts: a rung's absent `paint` is the painter's own; the test pins `none` as empty)
- severity: medium
- fix: packages/text-tools/src/node/textLadder.ts
- size: line
- cause: backdrop dropped with the glyphs
- confidence: sure

## Greek bars ignore `wrap`, so a wrapping node (every sticky note) shows one bar per paragraph in the wrong place
- where: packages/text-tools/src/node/textLadder.ts:47 (paintGreekText)
- scenario: Take a sticky note (`wrap: true`, `verticalAlign: 'center'` by default) holding one sentence that the full rung wraps to 4 lines. Zoomed into the greek range, it draws one bar clamped to the box width and centered as a single line. Zooming across 6 px then jumps from 1 centered bar to 4 lines. Commit 50f0713f04 says the bars are laid "where the full rung lays out the lines", but `lines = d.text.split('\n')` counts only hard breaks. `shrinkOf`'s height fit for `fit: 'shrink'` with wrap uses the same undercount.
- evidence: read
- severity: medium
- fix: packages/text-tools/src/node/textLadder.ts
- size: function
- cause: source lines used for wrapped lines
- confidence: sure

## The ladder sizes a node by `style.fontSize` alone, ignoring runs, so rich text sized in its runs drops to greek or vanishes too early
- where: packages/text-tools/src/node/textLadder.ts:34 (textFontSizeOf, TEXT_LADDER.sizeOf)
- scenario: A node with no `style.fontSize` (default 16) whose runs set `fontSize: 72`, which is what sizing a selection in the editor writes. At 0.15× zoom, `sizeOf` reads 16 × 0.15 = 2.4 px, so the node draws nothing, even though its glyphs would set at about 11 px. In the greek range, `paintGreekText` also uses `em` = 16 for the bar pitch and height, so the bars don't match the lines. The size should be the largest the style or any run sets. A `{ px }` run should keep the full rung, as a `{ px }` style does.
- evidence: read
- severity: medium
- fix: packages/text-tools/src/node/textLadder.ts
- size: function
- cause: runs not read for size
- confidence: likely

## `editEffectText` opens the text of any text-on-path effect clicked during path edit, not only the effect over the path being edited
- where: packages/text-tools/src/actions/editEffectText.ts:12 (textUnder)
- scenario: Path edit is open on path A, and the user clicks the body of an unrelated effect B, which lays text T2 along path C. `textUnder` checks only that some path edit is open (`open.editingId`) and that the clicked node has an `items` source. It never relates `under` to `editingId`, so the click opens T2 for editing instead of leaving path edit or selecting B. The module doc scopes the action to "path edit on a path an effect hides". The check should require that `under`'s effect is the one over `open.editingId`.
- evidence: read
- severity: low
- size: line
- cause: missing editingId relation check
- confidence: likely

## Files read
packages/text-tools/src/actionParamSchema.ts
packages/text-tools/src/actions/editEffectText.ts
packages/text-tools/src/actions/enterTextEdit.ts
packages/text-tools/src/actions/enterTextEditAt.ts
packages/text-tools/src/editor/canvasEditor.tsx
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

<!-- done: 4 findings, files read: 32 -->
