## "Zoom in" zooms out when the canvas is past 400%
- where: apps/guide-stoat/src/steps/36-large/commands.ts:12 (ZOOM_LIMITS, zoomBy)
- scenario: the main canvas gets `viewport={ZOOM}`, which sets only `min`, so the wheel, the zoom keys, and a pinch go up to the kit's `DEFAULT_MAX_ZOOM` of 8. At 800%, pressing the toolbar's or the View menu's "Zoom in" calls `zoomAt` with `max: 4`, which clamps the scale to 4: the view jumps out to half its size. It should zoom in or stay put.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/commands.ts, apps/guide-stoat/src/steps/36-large/Stoat.tsx
- size: line
- cause: the commands and the canvas have different maximum zooms (step 32 shares one limit between them)
- confidence: sure

## The "did not keep this document" toast stays up after New, though the new document is saved
- where: apps/guide-stoat/src/steps/36-large/Stoat.tsx:73 (SESSION_OPTIONS, LARGE_SESSION_OPTIONS)
- scenario: open the large document and switch browser tabs, so the save on hide fails and the large reporter raises the sticky toast `stoat.session`. Come back and choose New. The new document is saved through `SESSION_OPTIONS`, whose own `sessionSaveReporter` has `failing = false`, so it returns early and never dismisses the toast. It goes on saying "Boxes did not keep this document" over a document that is kept. The large reporter also still holds `failing = true`, so after the user closes the toast, the next failed save of a large document raises none.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/Stoat.tsx, packages/editor/src/sessionSaveNotice.ts
- size: function
- cause: two reporters with separate `failing` state share one toast id
- confidence: sure

## New, Open, and Open large document leave the last document's guides in place
- where: apps/guide-stoat/src/steps/36-large/Stoat.tsx:247 (useCommands onDocument)
- scenario: drag a guide off a ruler, then choose New or Open. `onDocument` only counts the document. The guides live in a store outside the scene, so the old document's guides are still drawn over the new one, and drags snap to them. Steps 35 and 40 call `clearGuides()` here.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/Stoat.tsx (use the `useRulers` of ../35-forge/rulers, which returns `clearGuides`)
- size: function
- cause: guide store not reset on a document load
- confidence: sure

## New and Open keep the old selection on whichever new nodes share its ids
- where: apps/guide-stoat/src/steps/36-large/commands.ts:44 (useCommands: stoat.new, stoat.open, stoat.openLarge)
- scenario: select Start (or Work) and choose New, or open another Stoat file. A load keeps each selected id the new document also has, and every Stoat document starts with the same ids, so the new document opens with its own Start selected, and Delete removes a box the user never picked. Step 35's `replaced()` clears the selection for this reason.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/commands.ts
- size: function
- cause: selection carried across a document load by id
- confidence: likely

## Connecting two boxes that touch or overlap adds an invisible link
- where: apps/guide-stoat/src/steps/36-large/connect.ts:92 (connectAction onEnd)
- scenario: drag Start's handle onto a box that overlaps or touches it. `addLink` runs for any `to`, but `linkPath` and `linkPose` answer null while the outlines leave no gap, so the document gains a node with no path at a 0 by 0 pose, and a "Connect" undo entry, with nothing drawn and nothing to pick. It should add no link, as step 35's `canLink` does.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/connect.ts, apps/guide-stoat/src/steps/36-large/link.ts
- size: function
- cause: the commit never asks whether the link has a line to draw
- confidence: sure

## A connect drag still commits after its source box is gone, and draws from where the box was
- where: apps/guide-stoat/src/steps/36-large/connect.ts:55 (connectAction start / overlay / onEnd)
- scenario: the source's center is read once, at the press. If the box is removed mid-drag (an Open that finishes loading, or a removal from outside the gesture), the overlay still runs from the old center, and a release over a box calls `addLink`. `scene.add` does not check `dependsOn`, so it records a link to a missing node, which draws nothing. If a loaded document has another box under that id, that box is linked instead. A source moved mid-drag shows a line from its old place. docs/unruled.md (scour fix 1708) rules that such a drag links nothing; steps 18, 19, 22, and 23 check the source again, and this one does not.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/connect.ts
- size: function
- cause: source captured at press and never checked again
- confidence: sure

## The connect drag snaps to the center of a covered box, then links the box on top
- where: apps/guide-stoat/src/steps/36-large/centers.ts:20 (BOX_CENTERS.collect)
- scenario: box B covers the center of box A. Dragging a link near A's center snaps the line to it and draws the center mark for A, but the release picks the topmost box at that point, so the link goes to B. The source checks only hidden, locked, and collapsed boxes. Steps 21, 26, 30, and 31 use `boxCenters(boxAt)`, which offers a center only when the drop there would pick that box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/centers.ts, apps/guide-stoat/src/steps/36-large/connect.ts
- size: function
- cause: the snap target and the drop's pick answer "which box is here" differently
- confidence: sure

## Shift does nothing during a connect drag that says it constrains
- where: apps/guide-stoat/src/steps/36-large/connect.ts:73 (connectAction start, `snap.begin`)
- scenario: hold Shift while dragging a link. The action declares `SNAP_ROLES`, and its comment says "Shift constrains, as on every snapping drag", so the role is offered and passed through `snapMods`. But `begin` is given no `constrain`, and the snap session ignores the modifier when that is absent (`inputSubspace.ts`: `if (!mods.constrain || c === undefined) return PLANE`). The line moves freely. Steps 20, 32, and 40 pass `constrain: { step: SNAP_ANGLE_STEP }`.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/connect.ts
- size: line
- cause: `constrain` missing from the snap session's options
- confidence: sure

## Drawing a box, or dropping a stencil, while the boxes layer is locked throws
- where: apps/guide-stoat/src/steps/36-large/BoxInsert.tsx:32 (commit)
- scenario: lock "boxes layer" in the Paint order tab, then drag with the box tool or click a stencil. `commit` applies `ops.insert` on `boxes` without checking the lock, and the scene's add throws on a locked layer (`refuseLayer(spec.layer, 'add to')`) rather than declining. The dep's contract is to return null for a refused insert. Step 35 has the guard, with the comment "the scene throws on one rather than decline it".
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/BoxInsert.tsx
- size: line
- cause: no lock check before the insert
- confidence: likely

## A picture dropped off every page lands on the backdrop layer once that is unlocked
- where: apps/guide-stoat/src/steps/36-large/BoxInsert.tsx:33 (commit, non-`box` kinds)
- scenario: unlock the backdrop layer in the Paint order tab, then drop an image on the workspace outside the pages. The kit's dep puts a top-level node on the first unlocked, shown layer, which is now `backdrop`. The picture paints under all the boxes and is missing from the Boxes list, since `listedOf` reads only the `boxes` layer. The dep declares `layer: () => 'boxes'`. Step 35's `onBoxes` moves such a node to the boxes layer.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/36-large/BoxInsert.tsx
- size: function
- cause: the covered dep's choice of layer is passed through unchecked
- confidence: sure

## An insert styled with no fill or no stroke gets the preference's color
- where: apps/guide-stoat/src/steps/36-large/BoxInsert.tsx:51 (commit)
- scenario: a `box` insert with `style: { fill: null }`. `InsertStyle` documents `null` as "paints none of it" and an absent key as the dep's own choice. `style?.fill ?? { color: prefs.get('newBox.fill') }` treats both alike, so the box is painted in the New boxes fill; `stroke: null` does the same.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/36-large/BoxInsert.tsx
- size: line
- cause: `??` conflates `null` (none) with `undefined` (unset)
- confidence: sure

## The overview draws the opening document's group as a gray block, hiding Work and Done
- where: apps/guide-stoat/src/steps/36-large/Stoat.tsx:187 (layers), 84 (COLLAPSE_BELOW_PX)
- scenario: open Stoat on a display with a device pixel ratio of 1. The overview fits two 600-unit pages in 240 px, a scale of about 0.17, so the 320-unit group is about 54 device pixels across. That is under the 96 px threshold both canvases share, so the group collapses. It has a border and no `background`, so the `box` rung fills it with the kit's fallback `rgba(128,128,128,0.45)`, and the overview shows a gray slab where the two boxes should be. Every group made with the Group action has the same data. The preference says it collapses "a group a few pixels across".
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/Stoat.tsx, apps/guide-stoat/src/steps/36-large/drawBox.ts, apps/guide-stoat/src/steps/36-large/document.ts
- size: function
- cause: a threshold chosen for the large document applied to groups with no background, in a small second canvas
- confidence: likely

## The frame readout can stay at "Waiting for a frame" on an idle canvas
- where: apps/guide-stoat/src/steps/36-large/FrameReadout.tsx:28 (effect)
- scenario: turn on "Count what each frame paints" and leave the canvas alone. The readout mounts in the same commit that turns the debug sink on, and subscribes to frames in an effect. If the redraw for the sink has already painted by then, no other frame comes, and the readout says "Waiting for a frame" until something moves. Step 40's copy calls `canvas.requestRedraw()` after subscribing, for this reason.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/36-large/FrameReadout.tsx
- size: line
- cause: subscribes without asking for a frame
- confidence: likely

## A stencil carry canceled by the window losing focus can still add a box on release
- where: apps/guide-stoat/src/steps/36-large/StencilPalette.tsx:113 (press, onCancel)
- scenario: press a stencil and drag, have the window lose focus with the button still down, then release over the same row. The carry is canceled with reason `'blur'`, but only `'escape'` arranges to swallow the click that release raises, so `onClick` adds a box from a canceled carry. Step 35 handles both reasons, and its test covers the blur case.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/36-large/StencilPalette.tsx
- size: line
- cause: `'blur'` left out of the reasons that leave the pointer down
- confidence: sure

## The Boxes list has no keyboard range selection
- where: apps/guide-stoat/src/steps/36-large/SelectionList.tsx:61 (SelectionList)
- scenario: focus a row and press Shift+Down or Shift+End in this `selectionMode="multiple"` list. `ItemList` reports a range only through `onSelectRange`, which is not passed, so focus moves and nothing is selected, while Stoat gives its selection an `order` so a range "walks the list's rows". Step 40 passes it, filtered through `scene.selectable`.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/36-large/SelectionList.tsx
- size: function
- cause: `onSelectRange` not wired
- confidence: likely

## A long name in the Boxes list pushes the page's name out of its row
- where: apps/guide-stoat/src/steps/36-large/Stoat.css:195 (.stoat-list-row, .stoat-list-page)
- scenario: in a 240 px sidebar, a group's row is named after all its members ("Group (Start, Work, Done, …)"), and a box's label can be any length. Neither span in the flex row may shrink with an ellipsis, and the page name is not held at its width, so a long name wraps or overflows and squeezes or hides the page name. Steps 32 and 40 clip the name with an ellipsis and keep the page name's place.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/36-large/Stoat.css
- size: line
- cause: no `min-width: 0`, overflow, or ellipsis on the name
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

<!-- done: 16 findings, files read: 30 -->
