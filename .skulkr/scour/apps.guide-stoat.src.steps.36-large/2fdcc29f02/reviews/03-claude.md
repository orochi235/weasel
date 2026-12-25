# Findings: apps.guide-stoat.src.steps.36-large

## The "did not keep this document" toast stays up after a later document saves
- where: apps/guide-stoat/src/steps/36-large/Stoat.tsx:77 (LARGE_SESSION_OPTIONS / SESSION_OPTIONS)
- scenario: Open large document, then switch browser tab. The save on hide fails and the large reporter raises the `stoat.session` toast with `ttlMs: null`. Come back and choose New: the small document saves, but `onSaved` is now the other `sessionSaveReporter`, whose own `failing` is false, so it returns early and never dismisses the toast. "Boxes did not keep this document" stays over a document that was kept. The large reporter also still has `failing` true, so if the user closes the toast and later opens the large document again, its failed save raises nothing. The reverse switch (small save fails, then the large document) leaves state crossed the same way. The toast should come down when a save lands, as the comment at line 63 says.
- evidence: read (`sessionSaveReporter` keeps `failing` per closure; `useSessionPersistence` calls the current render's `onSaved`)
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/Stoat.tsx, packages/editor/src/sessionSaveNotice.ts
- size: function
- cause: two reporters with private failure state share one toast id
- confidence: sure

## The opening document's group is drawn empty in the overview, with Work and Done missing
- where: apps/guide-stoat/src/steps/36-large/Stoat.tsx:88 (COLLAPSE_BELOW_PX, and the `layers` both canvases share)
- scenario: Open Stoat on a 1x display with default preferences. The overview fits two 600-unit pages in 240 px less 16 px padding a side, a scale of about 0.17, so the 320-unit opening group is about 55 device pixels, under 96, and collapses. That group has a `border` and no `background`, so its box is a dashed outline with nothing in it: Work and Done vanish while Start and Later, the same size, still draw. On a 2x display the same happens after adding a page, and in the main canvas when zoomed out below about 30% (1x). Any group made with Cmd+G gets the same border-only data from `GROUP_FACTORIES`. The preference promises "one filled box"; a group with nothing to stand in for its children should not collapse to an empty frame, or should have a fill.
- evidence: read (`collapseRungs` in packages/core/src/canvas/lod/lodWalk.ts gives every group a `box` rung with `children: 'skip'`; `fitViewToBounds` default padding is 16)
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/Stoat.tsx, apps/guide-stoat/src/steps/36-large/drawBox.ts, apps/guide-stoat/src/steps/36-large/document.ts
- size: function
- cause: collapse applied to groups that have no background to stand in for their contents
- confidence: likely

## An insert whose style says None is painted in the preference color
- where: apps/guide-stoat/src/steps/36-large/BoxInsert.tsx:48 (BoxInsert commit)
- scenario: An insert of kind `box` with `style: { fill: null }` or `{ stroke: null }`. `InsertStyle` documents `null` as "paints none of it" and an absent key as the dep's own choice, but `style?.fill ?? {...}` treats both as absent, so a box asked for with no fill comes out in `newBox.fill`, and one with no stroke comes out outlined. Null should give a fill or stroke with no paint.
- evidence: read
- severity: low
- size: line
- cause: `??` conflates null (None) with undefined (unset)
- confidence: sure

## A small box is drawn as a solid block of its stroke paint, whatever its fill and however thin or transparent the stroke
- where: apps/guide-stoat/src/steps/36-large/drawBox.ts:77 (BOX_PAINTER ladder, `block` rung)
- scenario: The rung fills the whole rect with the stroke's paint whenever `drawsStroke` is true. (1) Give a box's stroke a paint of opacity 0 or `transparent`, which is a paint: at 100% it shows its fill, and under 12 device pixels it disappears. (2) Set Fill to None in the Style panel: a hollow box turns into an opaque block when zoomed out, covering what is behind it. (3) An ordinary 120-wide box with a 2-unit stroke is about 97% fill across its width at that size, so a pale blue Start jumps to saturated #3182bd at the threshold; the comment's claim that such a box "shows little but its outline's color" does not hold, since a world-unit stroke shrinks with the box. The block should take the fill when there is a visible one, and not fill a hollow box solid.
- evidence: read
- severity: low
- size: function
- cause: stroke paint chosen by presence, ignoring the fill, the stroke's alpha and its share of the box
- confidence: sure

## A group holding a link is listed under the link's raw id
- where: apps/guide-stoat/src/steps/36-large/SelectionList.tsx:38 (nameOf)
- scenario: Connect two boxes, select both with their link (Select all does), and press Cmd+G. The link becomes a member of the group. The group's row maps `nameOf` over every child; a link is not a lane, picture or group and has no label child, so it falls through to `node.id`, and the row reads "Group (Start, Later, <generated id>)". Links are deliberately not listed as rows, so the group's name should leave them out or name them as links.
- evidence: read
- severity: medium
- size: line
- cause: children not filtered or named by role
- confidence: likely

## Holding Enter or Space on a stencil adds a box on every key repeat
- where: apps/guide-stoat/src/steps/36-large/StencilPalette.tsx:98 (onKeyDown, `activate`)
- scenario: Focus a stencil and hold Enter or Space a little long. Each repeated keydown reaches `add`, because neither `rowKey` nor this handler looks at `e.repeat`, so a stack of boxes lands on the canvas, each its own undo entry. With `HISTORY_LIMIT` at 20, under a second of repeats pushes the user's earlier history out. The kit's own rows that activate on keydown (DataGridRow, IsoTile, page tabs) all ignore repeats.
- evidence: read
- severity: low
- size: line
- cause: `e.repeat` not checked on activation
- confidence: sure

## A connect drag snaps to a covered box's center, then links the box on top
- where: apps/guide-stoat/src/steps/36-large/centers.ts:19 (BOX_CENTERS.collect)
- scenario: Box C overlaps box B and covers B's center. Drag a connection toward B's visible part: within 24 px the line's end jumps to B's center and shows the center mark for B. On release `boxAt(at)` picks the topmost box at that snapped point, which is C, so the link goes to C although the pointer was over B and the mark was B's. The source filters out hidden, locked and collapsed boxes so as to offer only what the drop would pick, but a covered center is still offered.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/36-large/centers.ts, apps/guide-stoat/src/steps/36-large/connect.ts
- size: function
- cause: snap target and drop target decided separately
- confidence: likely

## A link to a zero-width or zero-height box vanishes when the two centers line up on that axis
- where: apps/guide-stoat/src/steps/36-large/link.ts:19 (shareToOutline)
- scenario: Link a box of height 0 to another box whose center has the same y. `dy` is 0 and `halfHeight` is 0, so `halfHeight / Math.abs(dy)` is `0 / 0`, NaN; `Math.min` returns NaN, `a.share + b.share < 1` is false, and `endsOf` answers null: no line, and the link's pose falls back to the stored 0 by 0 one. Moved one unit off the axis, the link draws. The axis with no travel should not limit the share.
- evidence: read
- severity: low
- size: line
- cause: 0/0 on a degenerate box
- confidence: sure

## Files read

- apps/guide-stoat/src/steps/36-large/BoxColorSlider.tsx
- apps/guide-stoat/src/steps/36-large/BoxInsert.tsx
- apps/guide-stoat/src/steps/36-large/FrameReadout.tsx
- apps/guide-stoat/src/steps/36-large/Inspector.tsx
- apps/guide-stoat/src/steps/36-large/Panels.tsx
- apps/guide-stoat/src/steps/36-large/SelectionList.tsx
- apps/guide-stoat/src/steps/36-large/StencilPalette.tsx
- apps/guide-stoat/src/steps/36-large/Stoat.css
- apps/guide-stoat/src/steps/36-large/Stoat.tsx
- apps/guide-stoat/src/steps/36-large/StylePanel.tsx
- apps/guide-stoat/src/steps/36-large/centers.ts
- apps/guide-stoat/src/steps/36-large/clipboard.ts
- apps/guide-stoat/src/steps/36-large/commands.ts
- apps/guide-stoat/src/steps/36-large/connect.ts
- apps/guide-stoat/src/steps/36-large/document.ts
- apps/guide-stoat/src/steps/36-large/drawBox.ts
- apps/guide-stoat/src/steps/36-large/edits.ts
- apps/guide-stoat/src/steps/36-large/file.ts
- apps/guide-stoat/src/steps/36-large/handle.ts
- apps/guide-stoat/src/steps/36-large/icons.ts
- apps/guide-stoat/src/steps/36-large/large.ts
- apps/guide-stoat/src/steps/36-large/link.ts
- apps/guide-stoat/src/steps/36-large/menus.ts
- apps/guide-stoat/src/steps/36-large/model.ts
- apps/guide-stoat/src/steps/36-large/overview.ts
- apps/guide-stoat/src/steps/36-large/paint.ts
- apps/guide-stoat/src/steps/36-large/prefs.ts
- apps/guide-stoat/src/steps/36-large/preset.ts
- apps/guide-stoat/src/steps/36-large/sideFit.ts
- apps/guide-stoat/src/steps/36-large/toolbars.tsx

<!-- done: 8 findings, files read: 30 -->
