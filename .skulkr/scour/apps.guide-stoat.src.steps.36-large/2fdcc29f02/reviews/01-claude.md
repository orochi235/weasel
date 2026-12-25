# Findings: apps.guide-stoat.src.steps.36-large

## "Zoom in" zooms out when the view is past 400%
- where: apps/guide-stoat/src/steps/36-large/commands.ts:12 (ZOOM_LIMITS, used by `zoomBy`)
- scenario: the main canvas's `ZOOM` (Stoat.tsx:66) sets only `min`, so the wheel, keys, and pinch zoom to the kit's `DEFAULT_MAX_ZOOM` of 800%. Wheel to 600%, then run Zoom in: `zoomAt` clamps every result into `{ max: 4 }`, so the view drops to 400%. Zoom out at 800% also lands on 400%, not 640%. The commands and the canvas should share one range.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/commands.ts, apps/guide-stoat/src/steps/36-large/Stoat.tsx
- size: line
- cause: two zoom maximums for one view
- confidence: sure

## A connect drag still adds a link after its source box has left the scene
- where: apps/guide-stoat/src/steps/36-large/connect.ts:104 (connectAction `onEnd`)
- scenario: press a box's handle, and while dragging the box leaves the scene (an Open still reading its file loads another document, or a programmatic delete). On release `onEnd` never looks at `from` again, so `addLink` stores `dependsOn: [gone, to]`: an undo entry and a saved node that derives no path and is never drawn. If the loaded document has another box under the same id (`start`), that box is linked. It should link nothing, as docs/unruled.md (scour fix 1708) rules for Chapter 18, whose connect.ts checks `scene.incarnation(from)`; Chapters 19, 22, and 23 recheck the source too.
- evidence: read
- severity: medium
- size: function
- cause: source captured at press and never revalidated
- confidence: sure

## The connect preview line stays at the source's old center when the source moves mid-drag
- where: apps/guide-stoat/src/steps/36-large/connect.ts:103 (connectAction `overlay`)
- scenario: the source box moves or is removed while a connect drag runs (a scene edit from elsewhere, a loaded document). `overlay` keeps drawing from the `start` computed at the press, so the line begins where no box is; the link then made starts at the box's new place. Chapters 18 to 23 read the source's center at each overlay.
- evidence: read
- severity: low
- size: function
- cause: source center cached at press
- confidence: sure

## Releasing a connect drag on the source box links a box hidden beneath it
- where: apps/guide-stoat/src/steps/36-large/connect.ts:75 (`boxAt`)
- scenario: Start overlaps and covers another box. Drag from Start's handle and change your mind, releasing back on Start over the covered part. `boxAt` seeds `passed` with `from`, so the pick skips the visible source and answers the box under it, and a link is made to a box the user cannot see there. The comment says it "lands on what is drawn there". A drop on the source should link nothing, as Chapter 18 does since commit 0050b545c6 (resolve the visible target first, then reject the source).
- evidence: read
- severity: medium
- size: line
- cause: source excluded from the pick instead of rejected after it
- confidence: sure

## A box center covered by another box is offered as a snap target, and the drop links the covering box
- where: apps/guide-stoat/src/steps/36-large/centers.ts:19 (`BOX_CENTERS.collect`)
- scenario: a small box C sits over the middle of a larger box B. End a connect drag on a visible part of B, outside C but within 24 px of B's center. The end snaps to B's center and shows its center mark, then `onEnd` picks at that snapped point (connect.ts:102), where C is topmost, so the link joins C. The pointer and the mark both said B. The source filters centers the drop cannot pick (hidden, locked, collapsed) but not covered ones.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/centers.ts, apps/guide-stoat/src/steps/36-large/connect.ts
- size: function
- cause: snap offers a target the pick at the snapped point does not answer
- confidence: sure

## A connect drag released after the boxes layer or page is locked throws
- where: apps/guide-stoat/src/steps/36-large/connect.ts:28 (`addLink`)
- scenario: the `boxes` layer becomes locked while a connect drag runs (a document loaded with it locked, or an app call to `setLayerLocked`). `addLink` calls `scene.add` with no lock check, and the scene's lock guard throws out of `onEnd`. docs/unruled.md (scour fix 1708) rules that such a release links nothing and says nothing; Chapter 18's `addLink` returns early on a locked layer.
- evidence: read
- severity: low
- size: line
- cause: missing lock check before the write
- confidence: likely

## The box insert paints a preference color where the style says None
- where: apps/guide-stoat/src/steps/36-large/BoxInsert.tsx:48 (`commit`)
- scenario: an insert of kind `box` with `style: { fill: null }` or `{ stroke: null }`. `InsertStyle` documents a missing key as the dep's own choice and `null` as "paints none of it", but `style?.fill ?? { color: prefs… }` treats both the same, so the box comes out in the New boxes colors instead of unfilled or unstroked. Only `undefined` should fall back.
- evidence: read
- severity: medium
- size: line
- cause: `??` conflates null (None) with absent
- confidence: sure

## A group holding a link is listed under the link's raw node id
- where: apps/guide-stoat/src/steps/36-large/SelectionList.tsx:41 (`nameOf`)
- scenario: connect two boxes, select the boxes and the link, and press Mod+G. The Group action reparents every selected node, the link included, and `nameOf` maps over all the group's children. A link has no title, picture, or label child, so it falls through to `node.id`, and the Boxes tab reads "Group (Start, Later, <minted id>)". `listedOf` leaves links out of the list; the group's name should leave them out or call them "Link".
- evidence: read
- severity: medium
- size: line
- cause: fallback to node id for a role with no name
- confidence: sure

## The color slider announces the old color throughout a drag
- where: apps/guide-stoat/src/steps/36-large/BoxColorSlider.tsx:33 (BoxColorSlider)
- scenario: drag the thumb from the first swatch to the fourth. `valueText` comes from the stored box, which a preview leaves alone, and the Slider lays only the new `value` over the thumb it was given. So `aria-valuenow` moves while `aria-valuetext`, which wins for a screen reader, still says `#9ecae1` until release (and "A fill outside the palette" for a drag off -1). The text should follow the previewed value.
- evidence: read
- severity: low
- size: function
- cause: valueText derived from the stored value, not the shown one
- confidence: likely

## On a 1x display the overview draws the opening group as an empty outline, hiding Work and Done
- where: apps/guide-stoat/src/steps/36-large/Stoat.tsx:88 (COLLAPSE_BELOW_PX, applied to both canvases by `layers`)
- scenario: open Stoat with default preferences at devicePixelRatio 1. The two 600-wide pages and their gap fit the 240 px overview at about 0.17, so the 320-wide opening group is about 54 device pixels, under the 96 that collapse it. A collapsed group is drawn as its box with its children skipped, and this group (like every group the Group action makes, through `GROUP_FACTORIES`) has a border and no background. The overview therefore shows a dashed frame with nothing in it where two boxes are, in an 11-node document. The preference says it draws "a group a few pixels across as one filled box". Zooming the main canvas out to 30% does the same.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/Stoat.tsx, apps/guide-stoat/src/steps/36-large/drawBox.ts
- size: function
- cause: collapse applied to groups that have no stand-in fill
- confidence: likely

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

<!-- done: 10 findings, files read: 30 -->
