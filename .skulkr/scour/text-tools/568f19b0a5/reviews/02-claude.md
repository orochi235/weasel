## A sticky note (any text node with a background) vanishes entirely, background included, below 3 px of font size
- where: packages/text-tools/src/node/textLadder.ts:83 (TEXT_LADDER, `none` rung)
- scenario: whiteboard preset, a default sticky note (fontSize 18, 160×160 yellow background), zoom out to 15%: font is 2.7 device px, so the `none` rung (`children: 'skip'`, no paint) draws nothing, and the note's ~24 px yellow box, edge and shadow disappear from the board. The `greek` rung draws `textBackdropOf` for exactly this case, but the `none` rung doesn't. It should still draw the backdrop and leave out only the lines.
- evidence: read
- severity: medium
- fix: packages/text-tools/src/node/textLadder.ts
- size: function
- cause: rung decided by font size alone, ignores the box's own ink
- confidence: likely

## Passing `style` to the sticky tool drops the note's default wrap and centering
- where: packages/text-tools/src/tools/sticky/stickyNode.ts:72 (stickyData)
- scenario: `createStickyTool({ style: { fontFamily: 'Inter' } })` (or `createTextToolsPreset({ sticky: { style: … } })`): `look.style ?? STICKY_DEFAULTS.style` replaces `{ fontSize: 18, align: 'center', wrap: true }` wholesale, so the note's text no longer wraps (it runs off the side and the default `overflow: 'clip'` cuts it), is left-aligned, and is set at 16. StickyStyle says every field has a default in STICKY_DEFAULTS, but setting one style field loses the others. It should merge `{ ...STICKY_DEFAULTS.style, ...look.style }`.
- evidence: read
- severity: medium
- size: line
- cause: object default replaced, not merged
- confidence: sure

## The ladder sizes a node by its node-wide font size only, so rich text with larger runs, and shrink-to-fit text, gets the wrong rung
- where: packages/text-tools/src/node/textLadder.ts:39 (textFontSizeOf, TEXT_LADDER.sizeOf)
- scenario: a text node at style fontSize 16 with a 60-unit heading run, at zoom 0.3: the size read is 16×0.3 = 4.8 px, below `TEXT_FULL_FROM_PX`, so the readable 18 px heading is drawn as gray bars, and the bars are laid out at em 16, not at the run's size. Going the other way, a `fit: 'shrink'` note shrunk to a 3-unit size is still laid out as full glyphs at zoom 1, even though its glyphs are under 6 px. The rung should follow the largest size actually set (runs and fit), not `data.style.fontSize`.
- evidence: read
- severity: low
- size: function
- cause: size read from style alone, ignores runs and fit
- confidence: likely

## Greek bars put `start`/`end` alignment on the left/right regardless of direction
- where: packages/text-tools/src/node/textLadder.ts:66 (paintGreekText)
- scenario: RTL text (Arabic or Hebrew, `direction: 'rtl'` or auto-detected) with `align: 'start'`: the full rung sets it on the right, but the greek bars sit on the left (and `end` puts them on the right instead of the left), so the bars jump sides as the zoom crosses 6 px.
- evidence: read
- severity: low
- size: line
- cause: logical alignment mapped as physical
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
