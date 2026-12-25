## The overview draws whole pages as gray boxes, because `collapseBelowPx` collapses page nodes too
- where: apps/guide-stoat/src/steps/36-large/Stoat.tsx:209 (StoatEditor, `layers`)
- scenario: `lod: { collapseBelowPx: 96 }` applies to every `kind: 'group'` node with no ladder, and a page is a `kind: 'group'` node. "Collapse small groups" is on by default and both canvases take the slot. Open large document: ten pages of 4816 units fit the 240 px overview at under 0.5%, about 20 CSS px each. Every page is under 96 device px, so it takes the `box` rung: a translucent gray rect (`LOD_BOX_FILL`, a page has no data) and none of its content. The overview shows ten gray rects and no groups, and nothing in them can be picked there. It also happens in a small document: with four pages of 600 the overview scale is about 0.083, so each page is about 50 px wide and turns gray at dpr 1. On the main canvas the opening document's pages turn gray when zoomed out toward the 2% floor. The pages' groups should still be drawn, each as its own panel.
- evidence: read (`lodWalk.ts` `pick` tests only `node.kind === 'group'`; `buildSceneTree.ts` skips children at a skipping rung; `pageNodes.ts` `pageNodeSpec` makes pages `kind: 'group'` with `data: undefined`; `lodBox.ts` falls back to the gray fill)
- severity: high
- fix: packages/core/src/canvas/lod/lodWalk.ts, apps/guide-stoat/src/steps/36-large/Stoat.tsx
- size: function
- cause: page structure treated as a collapsible group
- confidence: sure

## The opening group, and any group made with Group, becomes a gray block hiding its boxes in the overview
- where: apps/guide-stoat/src/steps/36-large/drawBox.ts:16 (GROUP_FACTORIES), with document.ts:75 (`ID.group`)
- scenario: Open Stoat at dpr 1. Two 600-unit pages and the 40-unit gap fit the overview at about 0.168, so the 320-unit opening group is about 54 device px, under `COLLAPSE_BELOW_PX` (96). It draws at the `box` rung. The group's data holds only `border`, no `background`, so the rung fills it with the fallback gray and draws neither its border nor Work and Done. The overview of the default document therefore shows a gray slab in place of two of its boxes, and a press there gets the group. The same happens on the main canvas below 30%, and to every group `GROUP_FACTORIES` gives data to. Only the large document's groups name a `background` to collapse to. `model.ts` says a group's `background` is what it is drawn as while collapsed, and the preference says only a group "a few pixels across" collapses.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/Stoat.tsx, apps/guide-stoat/src/steps/36-large/drawBox.ts, apps/guide-stoat/src/steps/36-large/document.ts
- size: function
- cause: collapse applied to groups with no background to collapse to
- confidence: sure

## The "Boxes did not keep this document" toast never goes away after a small document saves
- where: apps/guide-stoat/src/steps/36-large/Stoat.tsx:81 (LARGE_SESSION_OPTIONS) and :66 (SESSION_OPTIONS)
- scenario: Each options object makes its own `sessionSaveReporter`, and each reporter keeps its own `failing` flag, though both name the toast `stoat.session`. Open large document, switch browser tabs (the save on hide is refused, and the large reporter raises the persistent toast), come back, choose New. The new document saves, but that calls the small reporter, whose `failing` is false, so it returns without dismissing. The toast still says the document is too large for storage, although "the toast stays up until a save lands". The large reporter's flag also stays true, so once the user closes that toast, a later large document that fails to save raises nothing.
- evidence: read (`packages/editor/src/sessionSaveNotice.ts`: `if (saved === !failing) return;`)
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/Stoat.tsx, packages/editor/src/sessionSaveNotice.ts
- size: function
- cause: two reporters with separate state share one toast id
- confidence: sure

## "Zoom in" zooms out when the canvas is past 400%
- where: apps/guide-stoat/src/steps/36-large/commands.ts:12 (ZOOM_LIMITS, used by `zoomBy`)
- scenario: The main canvas's `viewport` (`ZOOM` in Stoat.tsx) sets only `min`, so the wheel, the zoom keys, and a pinch go up to core's `DEFAULT_MAX_ZOOM` of 8. The commands clamp at 4. Wheel in to 600%, then press Zoom in: `zoomAt` clamps 7.5 to 4, so the view drops from 600% to 400%. One Zoom out at 600% also lands on 400% instead of 480%. The two should share one maximum.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/Stoat.tsx, apps/guide-stoat/src/steps/36-large/commands.ts
- size: line
- cause: two maximum zooms for one canvas
- confidence: sure

## A connect drag whose source box is deleted or moved mid-drag still links from the press-time source
- where: apps/guide-stoat/src/steps/36-large/connect.ts:74 (connectAction `start`, `overlay` and `onEnd`)
- scenario: The source's center is read once at the press. If the source goes during the drag (another canvas, an undo, a second pointer), the overlay keeps drawing from where it was, and a release over a box calls `addLink` with a `dependsOn` naming a node the scene no longer holds. `scene.add` does not check that list, so an invisible link is stored in the document under a "Connect" undo entry, parented to the page run because the missing node is on no page. If the source only moved, the preview line starts from its old center. Chapters 19 and 22 had this defect and were fixed in 94e905d7ea by reading the source at the overlay and the drop; this step's copy was not.
- evidence: read
- severity: medium
- size: function
- cause: source captured at press, never read again
- confidence: sure

## A link between touching or overlapping boxes takes a zero-size pose at its page's corner
- where: apps/guide-stoat/src/steps/36-large/link.ts:58 (linkPose), with connect.ts:33 (addLink)
- scenario: Link two boxes, then move one until they touch or overlap. `linkPose` answers `null`, so the link falls back to its stored pose, which `addLink` writes as `{ x: 0, y: 0, width: 0, height: 0 }` in the page's frame. A link selected at that moment has its selection frame jump to the page's top-left corner, and a selection of it with other nodes has its bounds stretched to that corner, so the inspector's position and align read a place the link never was. `addLink`'s comment says nothing reads the stored pose while `linkPose` answers, but `linkPose` does not always answer. A zero-size pose between the two boxes would keep it in place.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/36-large/link.ts, apps/guide-stoat/src/steps/36-large/connect.ts
- size: function
- cause: null derived pose falls back to a placeholder pose
- confidence: likely

## A group holding a link shows the link's raw id in its name in the Boxes list
- where: apps/guide-stoat/src/steps/36-large/SelectionList.tsx:39 (nameOf)
- scenario: Select two linked boxes and the link between them, then Group. The group's row is named from every child. A link is neither a lane, a picture, nor a group and has no label child, so `nameOf` falls through to `node.id`, and the row reads "Group (Start, <generated id>, Later)". `listedOf` leaves links out of the list, so the group's name should leave them out too, or name them as links.
- evidence: read
- severity: low
- size: line
- cause: group name built from children the list does not name
- confidence: likely

## An insert of a box with a `null` fill or stroke is painted in the preference colors
- where: apps/guide-stoat/src/steps/36-large/BoxInsert.tsx:48 (BoxInsert `commit`)
- scenario: `InsertStyle` says a key left out is the dep's own choice and `null` paints none of it. The `box` kind declares `InsertExtrasCommon`, so `{ kind: 'box', style: { fill: null } }` is valid. `style?.fill ?? { color: prefs.get('newBox.fill') }` treats `null` as absent, so a box asked for with no fill gets the preference's fill, and the same for `stroke`. It should store a fill or stroke with no `paint`.
- evidence: read
- severity: low
- size: line
- cause: `??` merges null (none) with undefined (default)
- confidence: sure

## "Fit page" is enabled and does nothing in a document with no pages
- where: apps/guide-stoat/src/steps/36-large/commands.ts:69 (`stoat.fitPage`)
- scenario: Open a file with no pages, such as one an earlier chapter's Stoat saved before pages (`file.ts` upgrades those labels so the file opens). `pages.shown` is null, so the View menu's row and the toolbar button run and change nothing, with no reason given, while the document-open fit handles the same case by going to `HOME_VIEW`. The command should refuse with a reason, as this file's group commands do, or fit what is there.
- evidence: read
- severity: low
- size: line
- cause: missing `enabled` for the no-page state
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

<!-- done: 9 findings, files read: 30 -->
