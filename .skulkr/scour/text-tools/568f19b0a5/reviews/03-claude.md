## The text ladder sizes a node by its node-wide style alone, so text whose runs are larger greeks or vanishes while still readable
- where: packages/text-tools/src/node/textLadder.ts:37 (textFontSizeOf, TEXT_LADDER.sizeOf)
- scenario: a text node with the default `style.fontSize` 16 and a run (e.g. a heading line set in the editor) at `fontSize: 48`, viewed at zoom 0.15. `sizeOf` gives 16 → 2.4 device px → rung `none`, so the node draws nothing, though the 48-unit run would be 7.2 px on screen, above `TEXT_FULL_FROM_PX`. At zoom 0.3 it greeks, with bars sized from the 16 em too (`paintGreekText` ignores runs as well). The same happens when a run is sized in `{ px }` (constant on screen) over a small world-sized style. The rung should come from the largest size the node sets, runs included.
- evidence: read
- severity: medium
- fix: packages/text-tools/src/node/textLadder.ts
- size: function
- cause: ladder reads `style.fontSize` only, never `runs`
- confidence: sure

## A double-click on a text node's overflowing glyphs doesn't open it, though a single click picks it there
- where: packages/text-tools/src/editor/textHitAt.ts:79 (textHitAt)
- scenario: drag a small text box and type a line longer than the box (`wrap` off, `overflow` visible, the defaults). The glyphs past the box's right edge are drawn, and `TEXT_PAINTER.silhouette` (the union of line boxes, uncut when not clipped) makes a click there select the node. A double-click on those same glyphs falls through: `textPoseContainsPoint` tests only the pose rect (`packages/text/src/hitTest.ts:47`), so `textAt` returns null and `enterTextEditAt` reports NotApplicable. Picking and edit-hit answer "is this text under the pointer" two different ways; the hit should also take the line boxes (cut to the box only when `overflow: 'clip'`).
- evidence: read
- severity: medium
- fix: packages/text-tools/src/editor/textHitAt.ts
- size: function
- cause: box-only containment test, unlike the silhouette
- confidence: likely

## A sticky tool given a partial `style` loses the default wrap and centering
- where: packages/text-tools/src/tools/sticky/stickyNode.ts:73 (stickyData)
- scenario: `createStickyTool({ style: { fontSize: 24 } })` (or `textToolsPreset`'s `sticky.style`). `look.style ?? STICKY_DEFAULTS.style` replaces the whole default `{ fontSize: 18, align: 'center', wrap: true }`, so the note's text stops wrapping and left-aligns. Since the note clips (`overflow: 'clip'`), anything longer than one short line gets cut at the note's edge. `STICKY_DEFAULTS` is documented as the look for "any field its tool leaves out", and `align`/`wrap` were left out. The style needs a field-level merge over the default.
- evidence: read
- severity: low
- fix: packages/text-tools/src/tools/sticky/stickyNode.ts
- size: line
- cause: shallow default for a nested style object
- confidence: likely

## Greek bars ignore `fit: 'shrink'` when choosing the rung, so shrunk text lays out full glyphs below the greek threshold
- where: packages/text-tools/src/node/textLadder.ts:84 (TEXT_LADDER.sizeOf)
- scenario: a sticky-sized box with `fit: 'shrink'` and long text shrinks to k = 0.2 of its 16 size, so it is drawn at 3.2 world units. At zoom 1 that is 3.2 device px, which belongs in `greek`, but `sizeOf` reports 16 and the `full` rung lays out unreadable glyphs. `paintGreekText` does apply the shrink (`shrinkOf`), so whether fit counts is answered two ways in one file.
- evidence: read
- severity: low
- fix: packages/text-tools/src/node/textLadder.ts
- size: function
- cause: sizeOf ignores fit
- confidence: likely

## Greek bars put `align: 'start'`/`'end'` on the left/right whatever the direction, so RTL text greeks on the wrong side
- where: packages/text-tools/src/node/textLadder.ts:66 (paintGreekText)
- scenario: Hebrew or Arabic text (direction `auto` resolving to rtl, or `direction: 'rtl'`) with `align: 'start'`. The glyphs sit at the right edge, but zooming out to the greek rung draws the bars at the left (`start` falls to `box.x`), and `end` draws them on the right instead of the left. The bars should resolve start/end against the paragraph's direction.
- evidence: read
- severity: low
- fix: packages/text-tools/src/node/textLadder.ts
- size: line
- cause: start/end mapped as if always ltr
- confidence: sure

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

<!-- done: 5 findings, files read: 32 -->
