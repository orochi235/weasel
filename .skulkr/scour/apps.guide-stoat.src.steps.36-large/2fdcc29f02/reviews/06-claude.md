## "Zoom in" zooms out once the wheel, keys, or a pinch have passed 400%
- where: apps/guide-stoat/src/steps/36-large/commands.ts:12 (ZOOM_LIMITS, zoomBy)
- scenario: The main canvas's `viewport` (`ZOOM` in Stoat.tsx:63) sets only `min`, so its wheel, zoom keys, and pinch go to the kit's 800%. The commands clamp to 400%. Wheel to 600%, then press Zoom in: `zoomAt` clamps 7.5 to 4, so the view jumps out to 400%. A fit of a small page can pass 400% the same way. It should stay put or zoom in, and every way of zooming should share one range. Chapter 32 got this fix (9baf0ebdf2); this chapter did not.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/commands.ts, apps/guide-stoat/src/steps/36-large/Stoat.tsx
- size: function
- cause: two zoom ranges for one canvas
- confidence: sure

## A connect drag links from a box that is gone, or from another document's box with the same id
- where: apps/guide-stoat/src/steps/36-large/connect.ts:59 (connectAction start / onEnd)
- scenario: `from` and its center are read once at the press. If a file finishes opening while the handle is being dragged, the release calls `addLink(scene, from, to)` with the old id. When the new document lacks that id, a link is stored whose `dependsOn` names a missing node: never drawn, but in the tree, the history, and the file. When it has the id (`start` is in every Stoat document), a different box is linked. The preview line also keeps starting at the press-time center. docs/unruled.md rules (2026-12-24, fix 1708) that such a drag links nothing and that a moved source is linked from where it is; Chapter 18 does this through `scene.incarnation`, this chapter does not.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/connect.ts
- size: function
- cause: source id and center captured at press, never revalidated
- confidence: sure

## Letting go of a connect drag throws when the boxes layer or the page is locked
- where: apps/guide-stoat/src/steps/36-large/connect.ts:24 (addLink)
- scenario: `addLink` calls `scene.add` on layer `boxes` under the page both boxes are on, with no lock check. If the layer becomes locked during the drag (the Paint order tab's lock toggle, a second pointer, or a file that finishes opening with the layer locked), `scene.add` hits `refuseLayer` / `refuse(parent)` and throws out of `onEnd`. The drop's pick skips locked targets, but `nodeAtPoint` is not the only path to a locked parent: a link between boxes on two pages goes under the page run, which can be locked too. docs/unruled.md rules that such a release links nothing and says nothing; Chapter 18's `addLink` checks the layer.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/36-large/connect.ts
- size: line
- cause: missing lock check before an add
- confidence: likely

## Shift does nothing during a connect drag, though the action declares it as its constraint
- where: apps/guide-stoat/src/steps/36-large/connect.ts:74 (connectAction, `snap.begin`)
- scenario: The action declares `modifierRoles: SNAP_ROLES`, and its comment says "Shift constrains, as on every snapping drag", so Shift is offered as "Constrain". The snap session is opened with no `constrain`, and `inputFlat` returns the whole plane when `req.constrain` is undefined. Holding Shift while dragging a link leaves the line free instead of holding it to 15 degree steps. Fixed in Chapter 32 (4681f6dc9d) and Chapter 40 (a3b16e81b1) with `constrain: { step: SNAP_ANGLE_STEP }`, not here.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/connect.ts
- size: line
- cause: snap request omits `constrain`
- confidence: sure

## Dropping a connection on a touching or overlapping box records an invisible link
- where: apps/guide-stoat/src/steps/36-large/connect.ts:95 (connectAction onEnd)
- scenario: Drag from Start's handle onto a box that overlaps or touches it. `addLink` writes a "Connect" undo entry, but `linkPath` and `linkPose` answer `null` for such boxes, so nothing is drawn or can be picked, and the link sits at its stored 0 by 0 pose. The user sees nothing happen, and the document gains a node that cannot be selected on the canvas. The drop should write nothing when the link would have no line, as Chapter 35 now does (e1935d73a8).
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/connect.ts, apps/guide-stoat/src/steps/36-large/link.ts
- size: function
- cause: drop does not ask whether the link has a line
- confidence: sure

## A connection snapped to a covered box's center links the box on top of it instead
- where: apps/guide-stoat/src/steps/36-large/centers.ts:17 (BOX_CENTERS.collect)
- scenario: Box C lies over box B's center, with C's own center elsewhere. A connect drag near B's center snaps to it and shows the center mark for B. The release then picks the topmost box at that point, which is C, and links C. The source filters out the boxes the drop cannot pick (hidden, locked, collapsed), but still offers a center where the drop picks a different box. The snap target and the drop should name the same box.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/36-large/centers.ts, apps/guide-stoat/src/steps/36-large/connect.ts
- size: function
- cause: snap target and drop target decided separately
- confidence: likely

## A link's ends ignore a box's `transform`, so they miss a skewed box's edge
- where: apps/guide-stoat/src/steps/36-large/link.ts:36 (edgeToward)
- scenario: Turn a box, select it with another box, and resize the pair along one axis. The kit's `remapRotatedLeaf` stores the leftover skew in the turned box's `pose.transform`, and the box is drawn as a parallelogram. `edgeToward` undoes only `rotation` and intersects the unskewed rounded rect, so a link to that box stops short of the drawn outline or runs inside it. The overlap test in `endsOf` is wrong for the same reason. It should map through the pose's whole frame (`poseFrameOf` and its inverse).
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/36-large/link.ts
- size: function
- cause: `RectPose.transform` not read
- confidence: sure

## New, Open, and Open large document keep the old document's selection
- where: apps/guide-stoat/src/steps/36-large/commands.ts:37 (useCommands: stoat.new, stoat.open, stoat.openLarge)
- scenario: Select Work and choose New. A load keeps the selected ids it still finds, and every Stoat document has the same fixed ids (`start`, `work`, `page-1`), so the new document opens with its own Work selected, and Delete or Paint acts on it. The same happens on opening a Stoat file. The node is another node, so nothing should be selected. Fixed in Chapter 35 (d34e26c7d6) with `scene.setSelection([])` after a successful load, not here.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/commands.ts
- size: function
- cause: selection not cleared on document replacement
- confidence: sure

## New, Open, and Open large document keep the old document's guides
- where: apps/guide-stoat/src/steps/36-large/Stoat.tsx:249 (StoatEditor, `onDocument`)
- scenario: Drag a guide off a ruler, then choose New or Open large document. Guides live in a store outside the document, and `onDocument` only bumps the fit counter, so the last document's guides stay drawn over the new one and still catch drags. The load has cleared the history that would undo them. Fixed in Chapter 40 (c3056f4ae4) and Chapter 35 (f6569c8094) by clearing guides once a document has loaded; `useRulers` here does not even expose `clearGuides`.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/Stoat.tsx, apps/guide-stoat/src/steps/23-containers/rulers.ts
- size: function
- cause: per-document state outside the scene not reset on load
- confidence: sure

## The dispatch log mixes the two canvases' records and misses the press that switches canvas
- where: apps/guide-stoat/src/steps/36-large/Stoat.tsx:33 (import of `DispatchLog` from 14-drags)
- scenario: Chapter 14's log was written for one canvas. It copies records into state from an effect that follows the active canvas's trace, starting at that trace's current cursor. Here there are two canvases: press on the overview, and the log keeps the main canvas's rows, then adds the overview's beneath no distinction, and leaves out the press that made the overview active, since it was recorded before the effect subscribed. In a production build an unwatched canvas records nothing at all until it is active. Chapters 15, 32 (010ce9b4dc), and 40 (b197ec9afe) use the version that reads the active trace, with a `WatchTrace` inside each canvas.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/Stoat.tsx
- size: function
- cause: single-canvas log used with two canvases
- confidence: sure

## The frame readout stays on "Waiting for a frame" when it is turned on over an idle canvas
- where: apps/guide-stoat/src/steps/36-large/FrameReadout.tsx:24 (FrameReadout effect)
- scenario: Turn on "Count what each frame paints" and leave the canvas alone. The frame drawn for the new `debug` prop can paint before this effect subscribes, and an idle canvas paints no other, so the readout shows "Waiting for a frame" until the user pans or edits. Chapter 40's copy was fixed for exactly this (12cd3f4ae4) by calling `canvas.requestRedraw()` after subscribing; this file still only subscribes.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/FrameReadout.tsx
- size: line
- cause: subscribes after the only frame, requests none
- confidence: likely

## Shift with an arrow, Home, or End selects no range in the Boxes list
- where: apps/guide-stoat/src/steps/36-large/SelectionList.tsx:62 (SelectionList)
- scenario: The list is `selectionMode="multiple"`. Focus a row and press Shift+Down. `ItemList` reports keyboard ranges only through `onSelectRange`, which is not passed, so focus moves and the selection stays as it was. A Shift+click on the same rows does select a range, so the pointer and the keyboard disagree. Chapters 27 (used by 32) and 40 pass `onSelectRange` filtered through `scene.selectable`.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/SelectionList.tsx
- size: line
- cause: `onSelectRange` not wired
- confidence: sure

## A long name in the Boxes list pushes the page's name out of view
- where: apps/guide-stoat/src/steps/36-large/Stoat.css:193 (.stoat-list-row)
- scenario: Group several boxes, or give a box a long label. The row is a flex row whose name span has no `min-width: 0`, `overflow`, or ellipsis, so the name keeps its full width and the page name after it goes past the clipped edge of the 240 to 480px sidebar. "Group (Work, Done, ...)" names reach this easily. Chapters 32 (f98b66c5cc) and 40 (586df66aae) cut the name with an ellipsis and hold the page's name to half the row.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/36-large/Stoat.css
- size: line
- cause: flex children cannot shrink
- confidence: sure

## Drawing a box while the boxes layer is locked throws
- where: apps/guide-stoat/src/steps/36-large/BoxInsert.tsx:30 (BoxInsert commit)
- scenario: Lock the boxes layer in the Paint order tab and drag with the box tool. The commit goes straight to `scene.applyBatch` with inserts on `boxes`, and the scene's `refuseLayer` throws rather than declining, so the gesture ends in an uncaught error where it should return `null`. Chapter 35's copy checks the layer's lock first (9f873b57ca).
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/BoxInsert.tsx
- size: line
- cause: missing layer-lock check before an insert
- confidence: likely

## An image dropped off the pages lands on the backdrop layer once that is unlocked
- where: apps/guide-stoat/src/steps/36-large/BoxInsert.tsx:31 (BoxInsert commit, the `below()` path)
- scenario: Unlock the backdrop layer, then drop an image file on the workspace beside the pages. For any kind but `box` the commit hands over to the kit's dep, which off every page picks the first unlocked layer. That is `backdrop`, though this dep's `layer()` answers `boxes`. The picture then paints under the pages' content and is missing from the Boxes list, which reads only the `boxes` layer. With `boxes` locked and `backdrop` unlocked, the image also goes to the backdrop instead of being declined. Fixed in Chapter 35 (9f873b57ca), not here.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/36-large/BoxInsert.tsx
- size: function
- cause: delegated insert picks its own layer
- confidence: likely

## Releasing a stencil press after the window lost focus adds a box
- where: apps/guide-stoat/src/steps/36-large/StencilPalette.tsx:112 (press, onCancel)
- scenario: Press a stencil, start carrying it, switch windows with the keyboard so the window blurs, come back, and let go over the row. The blur cancels the carry with the pointer still down, but only `reason === 'escape'` arms the click swallower, so the release clicks the row and `add(stencil)` inserts a box the user had canceled. The comment above the handler lists the window losing focus among the cancels. Chapter 35 handles `'blur'` beside `'escape'`, with `blur: false` on the follow-up session (40c2693102).
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/36-large/StencilPalette.tsx
- size: line
- cause: blur cancel not treated like Escape
- confidence: sure

## The color slider reads a faded fill as the plain swatch, and cannot set that swatch
- where: apps/guide-stoat/src/steps/36-large/edits.ts:95 (colorIndexOf, boxWithColor)
- scenario: Select Start and drag its fill's opacity to 30% in the Style panel, which stores `{ color: '#9ecae1', opacity: 0.3 }`. `colorIndexOf` compares only `paint.color`, so "Start's color" sits on the first swatch and says `#9ecae1`, though the box is nearly clear. `boxWithColor` also compares only `color`, so choosing that swatch returns `undefined` and leaves the fill faded, while every other swatch writes an opaque fill. A paint whose `opacity` is not 1 is a fill outside the palette, and picking the swatch should apply it.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/36-large/edits.ts
- size: function
- cause: solid paint compared by color, ignoring opacity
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

<!-- done: 17 findings, files read: 30 -->
