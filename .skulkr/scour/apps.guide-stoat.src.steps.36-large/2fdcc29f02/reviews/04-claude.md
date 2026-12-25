## Zoom in zooms out when the view is above 400%
- where: apps/guide-stoat/src/steps/36-large/commands.ts:12 (ZOOM_LIMITS, zoomBy)
- scenario: The wheel, keys and pinch on the main canvas stop at the kit's max of 8 (Stoat's `ZOOM` sets only `min`). Wheel in to 800%, then press the Zoom in button or menu row: `zoomAt` clamps every result into `max: 4`, so the view drops to 400%. Zoom in from anywhere in 400–800% zooms out, and Zoom out from 800% jumps to 400% rather than 640%.
- evidence: read (packages/core/src/core/viewport/zoomAt.ts clamps an out-of-range view back in; DEFAULT_MAX_ZOOM is 8)
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/commands.ts, apps/guide-stoat/src/steps/36-large/Stoat.tsx
- size: line
- cause: the commands and the canvas have different max zooms
- confidence: sure

## Guides placed over one document stay drawn and snapped to in the next one
- where: apps/guide-stoat/src/steps/36-large/Stoat.tsx:249 (useCommands onDocument)
- scenario: Drag a guide off a ruler, then run New, Open, or Open large document. `onDocument` only bumps the document count, so the old document's guides go on drawing and snapping over the new one. Chapters 19 to 22, 35 and 40 call `clearGuides()` here. This step uses `23-containers/rulers`, whose `useRulers` does not even return it.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/Stoat.tsx, apps/guide-stoat/src/steps/23-containers/rulers.ts (or use 35-forge/rulers.ts)
- size: function
- cause: guide store not reset on a document load
- confidence: sure

## New and Open leave a node of the new document selected
- where: apps/guide-stoat/src/steps/36-large/commands.ts:38 (useCommands: stoat.new, stoat.open, stoat.openLarge)
- scenario: Select Work and choose New. Every Stoat document has the same fixed ids and a load keeps the selected ids it still finds, so the new document opens with its Work selected, and Delete or Paint then acts on it. Page ids and the group's id behave the same through Open. Chapter 35 clears the selection after each load; this step does not.
- evidence: read
- severity: medium
- size: function
- cause: selection carried across loadState by id
- confidence: sure

## A connection dropped on a touching or overlapping box records an invisible link
- where: apps/guide-stoat/src/steps/36-large/connect.ts:92 (connectAction onEnd)
- scenario: Drag from a box's handle onto a box that overlaps or touches it. `addLink` runs unconditionally, but `endsOf` in link.ts gives `null` when no gap is left, so the document gains a node and a Connect undo entry for a link that is not drawn and cannot be picked. Chapter 35 checks `canLink` before adding.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/connect.ts, apps/guide-stoat/src/steps/36-large/link.ts
- size: function
- cause: the drop does not ask whether the link has a line
- confidence: sure

## A connection drag links a source that moved or was deleted since the press
- where: apps/guide-stoat/src/steps/36-large/connect.ts:55 (connectAction start: `start` captured once; onEnd)
- scenario: Start a drag from a box's handle, and while it runs the box is moved, or removed by an undo or by an opened file finishing its read. The overlay goes on drawing from the old center. If the box is gone, the release still calls `addLink` with `dependsOn` naming the missing id, leaving a link that never draws (or one tied to an unrelated box that has the same id). Chapters 19, 22 and 23 read the source at each use and link nothing when it is gone.
- evidence: read
- severity: medium
- size: function
- cause: source center and existence read only at press
- confidence: sure

## A guide or alignment snap pulls a connection off the box under the pointer
- where: apps/guide-stoat/src/steps/36-large/connect.ts:91 (connectAction onEnd: `boxAt(at)`)
- scenario: Release a connection just inside a box's edge while a guide, or another snap source, lies a few pixels outside that edge. The snapped point `at` is off the box, `boxAt(at)` is null, and nothing is linked although the pointer is over the box. Chapters 20, 21 and 26 fall back to the box under the pointer when Shift is not held.
- evidence: read
- severity: medium
- size: line
- cause: drop picks only at the snapped point
- confidence: sure

## Shift does nothing during a connection drag, though the action says it constrains
- where: apps/guide-stoat/src/steps/36-large/connect.ts:73 (connectAction: `snap.begin`)
- scenario: Hold Shift while dragging a connection. The comment says "Shift constrains, as on every snapping drag" and `modifierRoles: SNAP_ROLES` advertises the role, but the request has no `constrain`, and `inputFlat` returns the whole plane when it is undefined. The line moves freely. Chapter 40 passes `constrain: { step: SNAP_ANGLE_STEP }`.
- evidence: read (packages/core/src/domains/snap/inputSubspace.ts:21)
- severity: medium
- size: line
- cause: snap request without a constraint
- confidence: sure

## The connect drag snaps to a covered box's center and then links the box on top
- where: apps/guide-stoat/src/steps/36-large/centers.ts:23 (BOX_CENTERS collect)
- scenario: Box B's center lies under box C. Dragging a connection near that center snaps to it and shows B's center mark, but the release picks the topmost box at that point and links C. The source filters hidden, locked and undrawn boxes only; Chapters 21 and 26 offer a center only where the drop's own pick answers that box.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/36-large/centers.ts, apps/guide-stoat/src/steps/36-large/connect.ts
- size: function
- cause: snap targets and drop target decided by two different rules
- confidence: sure

## Drawing a box while the boxes layer is locked throws
- where: apps/guide-stoat/src/steps/36-large/BoxInsert.tsx:30 (BoxInsert commit)
- scenario: Lock the boxes layer in the Paint order tab, choose the box tool and drag. `commit` applies `ops.insert` onto layer `boxes` without checking the lock, and the scene's lock guard throws rather than declining the insert. Chapter 35 returns null first.
- evidence: read
- severity: medium
- size: line
- cause: no layer lock check before the insert
- confidence: sure

## An image dropped off the pages lands on the backdrop layer once that is unlocked
- where: apps/guide-stoat/src/steps/36-large/BoxInsert.tsx:31 (BoxInsert commit, non-box kinds)
- scenario: Unlock the backdrop layer in the Paint order tab and drop an image on the pasteboard. The covered dep puts a top-level node on the first unlocked, shown layer, which is `backdrop`, though this dep says `layer: () => 'boxes'`. The picture paints under every page and has no row in the Boxes list, which reads only the boxes layer. Chapter 35 moves it to `boxes` in the same entry.
- evidence: read
- severity: low
- size: function
- cause: delegated insert picks its own layer
- confidence: sure

## Paint and the color slider drop a fill's opacity
- where: apps/guide-stoat/src/steps/36-large/edits.ts:108 (boxWithColor); apps/guide-stoat/src/steps/36-large/paint.ts:47 (paintAction run)
- scenario: Give a box a 50% fill in the inspector's Style panel, then run Paint on it, or, for Start, move the color slider. Both write `fill: { paint: { color } }`, so the box becomes fully opaque. Chapter 46 keeps the opacity with `paintWithColor`, as the kit's own `setFill` with a color does.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/edits.ts, apps/guide-stoat/src/steps/36-large/paint.ts
- size: line
- cause: the paint is rebuilt from the color alone
- confidence: sure

## The color slider speaks the old color throughout a drag
- where: apps/guide-stoat/src/steps/36-large/BoxColorSlider.tsx:33 (BoxColorSlider `thumbs`)
- scenario: Drag Start's color thumb from blue to red. The slider draws its own in-progress thumb by spreading the given thumb with a new `value`, so `valueText` stays the stored color. `aria-valuenow` moves while `aria-valuetext` still says "#9ecae1" (or "A fill outside the palette") until release. A screen reader reads the wrong color for the whole preview.
- evidence: read (packages/ui/src/components/Slider/thumbParts.ts, SliderThumb.tsx:60)
- severity: low
- size: function
- cause: valueText fixed to the stored value, not derived from the shown one
- confidence: sure

## A box with a transparent or faint outline vanishes when zoomed out
- where: apps/guide-stoat/src/steps/36-large/drawBox.ts:36 (drawsStroke, used by the `block` rung)
- scenario: Set a box's stroke opacity to 0 in the Style panel, or its color to `transparent`. Up close the box shows its fill. Below 12 device pixels the block rung sees a stroke paint with a width, takes that paint for the whole block, and draws an invisible rect, so the box disappears. A stroke at 10% opacity makes a solid box nearly vanish the same way.
- evidence: read
- severity: medium
- size: function
- cause: "draws an outline" ignores the paint's opacity
- confidence: sure

## On a 1x display the overview hides Work and Done behind a gray block
- where: apps/guide-stoat/src/steps/36-large/Stoat.tsx:171 (layers, shared by both canvases); COLLAPSE_BELOW_PX at line 88
- scenario: Open Stoat on a display with a device pixel ratio of 1. The overview fits two 600-unit pages into 240 px, about 0.17, so the 320-unit opening group is about 55 device pixels, under the 96 at which groups collapse. That group, like any the Group action makes, has a `border` but no `background`, so the box rung paints the engine's fallback `rgba(128,128,128,0.45)` over its box and skips the children. Two of the document's four boxes are missing from the overview, which exists to show every page. At a ratio of 2 they show.
- evidence: read (packages/core/src/canvas/lod/lodBox.ts, lodWalk.ts)
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/Stoat.tsx, apps/guide-stoat/src/steps/36-large/document.ts, apps/guide-stoat/src/steps/36-large/drawBox.ts
- size: function
- cause: a collapse threshold tuned for the large document applied to every document and both canvases
- confidence: likely

## The collapse preference says "a few pixels across" for a 96-pixel threshold
- where: apps/guide-stoat/src/steps/36-large/prefs.ts:73 (STOAT_PREFS large.collapse)
- scenario: The preferences dialog describes the switch as drawing "a group a few pixels across as one filled box". The threshold is 96 device pixels of the group's longest side, and with hysteresis a collapsed group reopens only at 144. A user sees a group about a hundred pixels wide lose its contents, which the description says does not happen.
- evidence: read
- severity: low
- size: line
- cause: description does not match COLLAPSE_BELOW_PX
- confidence: sure

## Shift with the arrow keys does not extend the selection in the Boxes list
- where: apps/guide-stoat/src/steps/36-large/SelectionList.tsx:59 (SelectionList)
- scenario: Focus a row of the Boxes tab and press Shift+Down, or Shift+End. The list declares `selectionMode="multiple"` but passes no `onSelectRange`, and without it the kit's `ItemList` only moves focus. Chapters 27 and 40 select the range, leaving out rows the scene would not select.
- evidence: read (packages/ui/src/components/ItemList/ItemList.tsx:82)
- severity: medium
- size: function
- cause: range callback missing
- confidence: sure

## A long name pushes a row's page out of view in the Boxes list
- where: apps/guide-stoat/src/steps/36-large/Stoat.css:201 (.stoat-list-row, .stoat-list-page); apps/guide-stoat/src/steps/36-large/SelectionList.tsx:69
- scenario: Give a box a long label, or group several boxes, whose row is named "Group (a, b, c, …)", in a 260 px sidebar. The row does not wrap and clips its overflow, and the name span has no `min-width: 0` or ellipsis, so the name takes the whole row and the page name after it is clipped away. Chapters 26, 30 and 40 give the name `.stoat-list-name` for this.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/36-large/Stoat.css, apps/guide-stoat/src/steps/36-large/SelectionList.tsx
- size: function
- cause: unshrinkable flex item in a clipped row
- confidence: sure

## Fit page stays enabled and does nothing in a document with no pages
- where: apps/guide-stoat/src/steps/36-large/commands.ts:70 (stoat.fitPage)
- scenario: Open a file whose scene has no pages, a case the app handles elsewhere through `NO_PAGES`. `pages.shown` is null, so the View menu's Fit page and its button look available and silently do nothing. Chapter 46 disables the command with "There are no pages".
- evidence: read
- severity: low
- size: line
- cause: no `enabled` on a command that can have no target
- confidence: sure

## "Skip what is off screen" never skips a lane
- where: apps/guide-stoat/src/steps/36-large/drawBox.ts:91 (LANE_PAINTER)
- scenario: In a document past the index's 512 nodes that holds a lane, with culling on, pan until the lane is far off screen. `LANE_PAINTER` declares no `bounds`, which the chapter itself says means "cannot be bounded", so the lane and its title are painted at every view and counted in the frame readout. The preference promises to paint only nodes whose bounds meet the view.
- evidence: read
- severity: low
- size: function
- cause: painter without `bounds`
- confidence: likely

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

<!-- done: 19 findings, files read: 30 -->
