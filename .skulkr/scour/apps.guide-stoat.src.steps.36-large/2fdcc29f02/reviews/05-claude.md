## Resizing any box of the large document jumps it to 60 by 40, because the minimum is larger than the boxes
- where: apps/guide-stoat/src/steps/36-large/Stoat.tsx:104 (DRAG_OPTIONS)
- scenario: File > Open large document, enter a group, select a box (`LARGE.box` is 36 by 24) and drag its right edge by one pixel. `clampMinSize({ minWidth: 60, minHeight: 40 })` returns an extent of 60 for any extent under 60, so the box snaps from 36 to 60 wide, overlapping its neighbor (pitch 44), and it can never be resized to 37 or back to 36. A corner drag goes to 60 by 40. The same happens to a box drawn with the box tool smaller than 60 by 40 (the tool draws from 8 px) and to a small picture. A node already under the minimum should not be grown by the drag; the floor should be no larger than the size the node started at.
- evidence: read (`clampAxis` in packages/editing/src/actions/resize/behaviors/clampMinSize.ts has no exemption for a start size under the minimum)
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/Stoat.tsx, packages/editing/src/actions/resize/behaviors/clampMinSize.ts
- size: function
- cause: fixed minimum applied to nodes that start below it
- confidence: sure

## The Zoom in and Zoom out commands ignore the pan limit the canvas holds every other zoom to
- where: apps/guide-stoat/src/steps/36-large/commands.ts:63 (zoomBy)
- scenario: Pan the main canvas to the left limit (view.x = -200, `panLimit`) at 100%, then press the Zoom out button. `zoomBy` hands `zoomAt(...)` straight to `setView`, the state behind the controlled `view` prop, so it never passes through `clampView`; `reclamp` runs only when the canvas size or the bounds change. The view goes past `viewBounds` (x near -270 on a 560 px canvas), showing workspace the wheel, keys, and pinch never reach. The next wheel or hand pan goes through the canvas's own write, which clamps, and the view jumps back. Both ways of zooming should stop at the same limit.
- evidence: read (packages/core/src/canvas/useCanvasView.ts `write` and `reclamp`)
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/commands.ts, apps/guide-stoat/src/steps/36-large/Stoat.tsx
- size: function
- cause: controlled view written without clampView
- confidence: sure

## A box whose outline is fully transparent disappears when zoomed out
- where: apps/guide-stoat/src/steps/36-large/drawBox.ts:42 (drawsStroke, read by BOX_PAINTER's `block` rung)
- scenario: Give a box a stroke with opacity 0 (`{ color: '#de2d26', opacity: 0 }`, or the color `transparent`), a valid `Paint` that the Style panel's stroke field writes verbatim through `setStroke`. Drawn in full, the box shows its fill. Below `FULL_FROM_PX` device pixels the `block` rung asks `drawsStroke`, which checks only that a paint exists and the width is above 0, so it paints the whole block in the invisible stroke paint and the box vanishes. It should fall back to the fill, as it does for a stroke with no paint. A mostly transparent stroke likewise makes an opaque box fade out at a distance.
- evidence: read
- severity: medium
- size: function
- cause: paint opacity ignored when choosing the block's color
- confidence: sure

## A group holding a link is listed under the link's raw id
- where: apps/guide-stoat/src/steps/36-large/SelectionList.tsx:35 (nameOf)
- scenario: Connect Start to Work's box, Select All, then Group. Select All takes the link too, and the Group action reparents every selected node, so the link is a child of the new group. The group's row maps `nameOf` over all its children; a link is no lane, picture, or group and has no label child, so it falls through to `node.id`. The row reads "Group (Start, …, <generated id>)". A link gets no row of its own and has no name, so it should be left out of the group's name, or named "Link".
- evidence: read (packages/editing/src/actions/edit/group.ts reparents every root in the selection, followers included)
- severity: low
- size: line
- cause: node kinds with no name fall back to the id
- confidence: sure

## An insert asking for no fill or no stroke gets the preference colors
- where: apps/guide-stoat/src/steps/36-large/BoxInsert.tsx:47 (BoxInsert commit)
- scenario: `insert.commit(bounds, { kind: 'box', style: { fill: null } }, …)`. `InsertStyle` says a key left out is the dep's choice and `null` paints none, and the kit's own dep keeps the two apart. Here `style?.fill ?? { color: prefs.get('newBox.fill') }` treats `null` as left out, so the box is filled with the preference color; `stroke: null` is outlined the same way. It should make a fill or stroke with no `paint`.
- evidence: read (packages/core/src/interactions/actions/insertDeps.ts `InsertStyle`)
- severity: low
- size: line
- cause: `??` conflates null (none) with undefined (default)
- confidence: sure

## The `box` insert kind accepts a `minSize` that the dep silently drops
- where: apps/guide-stoat/src/steps/36-large/BoxInsert.tsx:14 (InsertExtrasByKind.box)
- scenario: The kind is declared as `{ kind: 'box'; label?: string } & InsertExtrasCommon`, so `insert.commit(bounds, { kind: 'box', minSize: { width: 60, height: 40 } })` type-checks. `commit` reads only `label` and `style`, and `BoxData` has no `minSize`, so a later resize never holds the box to it, where the kit's own kinds keep it as `data.minSize`. Either keep it on the data or declare the kind with `style` alone.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/36-large/BoxInsert.tsx, apps/guide-stoat/src/steps/36-large/model.ts
- size: design
- cause: declared type wider than what commit reads
- confidence: sure

## A link to a zero-width box straight above or below another is not drawn
- where: apps/guide-stoat/src/steps/36-large/link.ts:20 (shareToOutline)
- scenario: One box has width 0 and its center is directly above the other's, so `dx` is 0. `halfWidth / Math.abs(dx)` is 0/0, NaN, and `Math.min` returns NaN; `endsOf` compares `NaN < 1`, gets false, and answers `null`. The link draws nothing and `linkPose` leaves it at its stored 0 by 0 pose. Move either box sideways by any amount and the link appears. The same happens for a zero-height box level with the other (`dy` 0). An axis the line does not move along should not limit the share.
- evidence: read
- severity: low
- size: line
- cause: 0/0 when the extent and the direction are both zero
- confidence: sure

## Fit page is enabled in a document with no pages, and does nothing
- where: apps/guide-stoat/src/steps/36-large/commands.ts:69 (useCommands, stoat.fitPage)
- scenario: Open a file that holds no pages, a state Stoat handles elsewhere (`NO_PAGES` in Stoat.tsx, "No page" in the list). `pages.shown` is null, so the View toolbar's button and the menu row look available, and a press is a silent no-op. The command passes no `enabled`, while the other commands that cannot run refuse with a reason. It should refuse, or fit the `NO_PAGES` rect as the overview does.
- evidence: read
- severity: low
- size: line
- cause: missing `enabled`
- confidence: sure

## Files read
apps/guide-stoat/src/steps/36-large/BoxColorSlider.tsx
apps/guide-stoat/src/steps/36-large/BoxInsert.tsx
apps/guide-stoat/src/steps/36-large/FrameReadout.tsx
apps/guide-stoat/src/steps/36-large/Inspector.tsx
apps/guide-stoat/src/steps/36-large/Panels.tsx
apps/guide-stoat/src/steps/36-large/SelectionList.tsx
apps/guide-stoat/src/steps/36-large/StencilPalette.tsx
apps/guide-stoat/src/steps/36-large/Stoat.css
apps/guide-stoat/src/steps/36-large/Stoat.tsx
apps/guide-stoat/src/steps/36-large/StylePanel.tsx
apps/guide-stoat/src/steps/36-large/centers.ts
apps/guide-stoat/src/steps/36-large/clipboard.ts
apps/guide-stoat/src/steps/36-large/commands.ts
apps/guide-stoat/src/steps/36-large/connect.ts
apps/guide-stoat/src/steps/36-large/document.ts
apps/guide-stoat/src/steps/36-large/drawBox.ts
apps/guide-stoat/src/steps/36-large/edits.ts
apps/guide-stoat/src/steps/36-large/file.ts
apps/guide-stoat/src/steps/36-large/handle.ts
apps/guide-stoat/src/steps/36-large/icons.ts
apps/guide-stoat/src/steps/36-large/large.ts
apps/guide-stoat/src/steps/36-large/link.ts
apps/guide-stoat/src/steps/36-large/menus.ts
apps/guide-stoat/src/steps/36-large/model.ts
apps/guide-stoat/src/steps/36-large/overview.ts
apps/guide-stoat/src/steps/36-large/paint.ts
apps/guide-stoat/src/steps/36-large/prefs.ts
apps/guide-stoat/src/steps/36-large/preset.ts
apps/guide-stoat/src/steps/36-large/sideFit.ts
apps/guide-stoat/src/steps/36-large/toolbars.tsx

<!-- done: 8 findings, files read: 30 -->
