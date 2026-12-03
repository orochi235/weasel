## A sticky tool given a partial `style` loses the note's default centering and wrapping
- where: packages/text-tools/src/tools/sticky/stickyNode.ts:73 (stickyData)
- scenario: `useStickyTool({ style: { fontSize: 24 } })` (or `createTextToolsPreset({ sticky: { style: { fontSize: 24 } } })`). `stickyData` writes `look.style ?? STICKY_DEFAULTS.style`, so the note's style is `{ fontSize: 24 }` alone: `align: 'center'` and `wrap: true` are gone, and typed text runs left-aligned on one line, cut at the note's edge (overflow is `'clip'`). `StickyStyle` says "Every field has a default", and every `TextStyle` field is optional, so a caller changing only the size expects the other defaults to stay; the style should merge over `STICKY_DEFAULTS.style`.
- evidence: read
- severity: medium
- fix: packages/text-tools/src/tools/sticky/stickyNode.ts
- size: line
- cause: default object replaced, not merged
- confidence: sure

## The level-of-detail ladder sizes text by its node style only, so text whose runs are larger vanishes or turns to tiny bars when zoomed out
- where: packages/text-tools/src/node/textLadder.ts:84 (TEXT_LADDER.sizeOf, textFontSizeOf)
- scenario: a text node with the default style (16) whose runs set a heading at 72 (what the editor's character controls write). At a zoom of 0.15, `sizeOf` reports 16 × 0.15 = 2.4 px, under `TEXT_GREEK_FROM_PX`, so the `none` rung draws nothing, though the 72-unit heading would be about 11 px on screen and readable. Between 3 and 6 px the greek bars use the style's 16 for bar height and pitch, so the heading shows as bars a quarter of its size. `sizeOf` should take the largest size the style and the runs set, and the greek painter the same.
- evidence: read
- severity: medium
- fix: packages/text-tools/src/node/textLadder.ts
- size: function
- cause: runs' fontSize ignored
- confidence: likely

## Greek bars ignore `wrap`, so a wrapped paragraph (every sticky note) draws as one bar
- where: packages/text-tools/src/node/textLadder.ts:47 (paintGreekText)
- scenario: a sticky note (`wrap: true` by default) holding one 200-character paragraph, zoomed out to the greek rung (fontSize 18, zoom about 0.2, ordinary on a whiteboard). `lines = d.text.split('\n')` yields one line, so the painter draws a single bar capped at `box.width`, vertically placed as one line, where the glyphs would fill several lines. The rung's stand-in shows a different text block than the next zoom step draws. `shrinkOf` under `fit: 'shrink'` makes the same one-line assumption when wrap is on. Wrapped lines should be estimated from the box width (characters × `CHAR_WIDTH` × em).
- evidence: read
- severity: low
- fix: packages/text-tools/src/node/textLadder.ts
- size: function
- cause: source lines taken as laid-out lines
- confidence: sure

## Greek bars place `start`/`end` alignment as left/right regardless of direction
- where: packages/text-tools/src/node/textLadder.ts:63 (paintGreekText)
- scenario: RTL text (Arabic, Hebrew) with `align: 'start'` (or the default with `direction: 'rtl'`) draws its glyphs at the right edge, but its greek bars are drawn at the left (`'start'` falls through to `box.x`), and `'end'` goes right. At the zoom where the rung switches, the block jumps sides. The direction should be resolved as the text layout resolves it.
- evidence: read
- severity: low
- fix: packages/text-tools/src/node/textLadder.ts
- size: line
- cause: logical alignment not resolved against direction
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
