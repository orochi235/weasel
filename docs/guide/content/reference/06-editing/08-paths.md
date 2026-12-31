---
packages: [path-tools, core, geom]
---

# 6.8 Paths

A **path** here is a node whose geometry is an editable polygon: a `PolygonPath` command stream of lines and
cubic curves, one or more subpaths, each open or closed. **Path edit** opens one path at a time and lets drags,
clicks, and keys work on its **anchors** (the on-curve points), their **handles** (the control points either side),
and the **segments** between them. Around it sit tools that draw paths, cut them, reshape them, and change their
stroke width, and commands that run on the selected paths. Each family is a `FeaturePreset` an app turns on.

| Import | Carries | React |
|---|---|---|
| `@weasel-js/path-tools` | The tools and their hooks, the actions a host binds itself, the path-edit extensions and their factories, the outline adapters, the hosts (`createPathEditHost`, `createMachinePathEditHost`, `usePathEditMode`), `pathEditAidsSchema`, and `pathToolsKitSettingsSchema`. | A required peer (`>=18`). The `use…` hooks and the preset components need it. |
| `@weasel-js/path-tools/presets` | Every preset under a short name: `pathTools.paths`, `pathTools.pathTools`, and one per family. | As above. |
| `@weasel-js/path-tools/groups` | The `group` names path-tools' own actions sit in: `anchorSelection`, `constraints`, `nudgeAnchors`, `text`, `pathEffects`, `pathOverlays`. The rest sit in core's `anchors` and `path` groups and editing's `edit` and `pathfinder`. | As above. |
| `@weasel-js/path-tools/icons` | The icon table for the package's glyphs. | No. |
| `@weasel-js/core` | The path-edit dep (`EditAnchorsDep`), the extension seam (`PathEditExtension`, `PathRepresentation`, `GEOMETRY_BOUND_DATA`), where a node keeps its path (`classifyPathStorage`, `resolveEditablePathOf`, `storeEditablePath`, `pathEditPathOf`), the path-command helpers (`operandPathNodes`, `reshapeOps`, `pathCopy`), `PATH_GESTURE_TAGS`, `pathOperationTags`, and `<SceneCanvas pathEdit defaultPathEdit>`. | A required peer. `<SceneCanvas>` needs it. |
| `@weasel-js/geom` | The anchor model every edit here runs on (`pathToAnchors`, `editAnchorSetTracked`, and the edits on an `AnchorSet`), and the path functions behind each command. | No. |

path-tools takes `@weasel-js/core`, `@weasel-js/geom`, and `react` as peers. Its tier is `plugin`.

Paths as values, path commands, flattening, and every geom function named here are
[§2.1](../02-foundations/01-geometry.md); stroke width and stroke style as paint,
[§2.2](../02-foundations/02-paint-and-stroke.md); node kinds, [§3.2](../03-the-scene/02-nodes.md); ops and batches,
[§3.12](../03-the-scene/12-changing-a-scene.md); editing sessions, [§3.17](../03-the-scene/17-editing-sessions.md).
Actions are [§5.3](../05-input/03-actions.md), bindings [§5.5](../05-input/05-bindings.md), ongoing actions
[§5.7](../05-input/07-ongoing-actions.md), keymaps [§5.11](../05-input/11-keymaps.md), tools
[§5.12](../05-input/12-tools.md), presets [§5.14](../05-input/14-presets.md), snapping
[§5.18](../05-input/18-snapping.md), and modes [§5.19](../05-input/19-modes-and-capabilities.md). Inserting shapes is
[§6.6](06-making-shapes.md); booleans and the Shape Builder, [§6.7](07-booleans.md); path effects and warps
(`pathEffects/` and `warp/` in this package), [§6.9](09-path-effects-and-warps.md); brushes
and shared tool options, [§6.15](15-brushes-and-tool-options.md); the last-operation panel that
replays a command with new params, [§6.16](16-the-last-operation.md).

## Presets

`features={[presets.draw, pathTools.pathTools]}`, with `presets` from `@weasel-js/editing/presets`, turns on every
family but Drape and handle snapping, which change what every anchor or handle drag does and are added on their own.
Every family preset assumes `paths`, which opens a path for editing; `pathTools` includes it.

| Preset (`/presets` name) | Brings |
|---|---|
| `paths` | Includes `anchorKeys`, `outlines`, `pathEdit`, and `pathCommands`. |
| `anchorKeys` | The four anchor nudges, `deleteAnchors`, and `leavePathEdit`. It `refines` `nudge`, `delete`, and `escape`, so each is tried ahead of its node-level twin. |
| `pathEdit` | The `anchors` tool; `editAnchors`, `enterPathEdit`, `selectAnchor`, `areaSelectAnchors`, `insertPathAnchor`, `bendSegment`, `cutPathAtAnchor`, `retractHandles`, `makeHandlesSymmetric`, `averageAnchors`, `joinAnchors`, and `setAnchorField`. |
| `pathCommands` | `simplifyPath`, `offsetPath`, `snipAtCrossings`, `joinPaths`, and `releaseCompound`. |
| `outlines` | `createOutlines` and `outlineStroke`, and the `createOutlinesAdapter` dep over the canvas's scene (`OutlinesDeps`). |
| `pathTools` | `paths` and every preset below but `handleSnap`, plus `pathEffects`, `warp`, and editing's `presets.booleans`. |
| `sand`, `tug`, `knead`, `snip`, `reach` | The action the tool of that name binds. |
| `bridge` | `bridgePaths` and `bridgeAnchors`. |
| `handleLocks` | `handleLock.angle` and `handleLock.length`. |
| `fairing` | `fairAnchors`. |
| `anchorSelection` | The six anchor-selection commands. |
| `resample`, `addExtremes` | `resamplePath`; `addExtremeAnchors`. |
| `segmentType` | `convertSegments` and `convertSegmentAt`. Refines `paths`. |
| `pathStructure` | `setPathStart`, `reversePath`, `pathEdit.show.direction`, and the direction marks. |
| `curvatureComb` | `pathEdit.show.comb` and the comb. |
| `poise` | `poiseHandles`, `equalizeHandles`, `pathEdit.show.poise`, and the poise marks. Refines `paths`. |
| `constraints` | `constrainAnchors`, `unconstrainAnchors`, `deleteConstraint`, `linkAnchor`, the constraint marks, and the broken-link marks. |
| `fillet` | `editFillet`, `setFillets`, `cycleFillet`, `pathEdit.show.fillets`, and the corner widgets. Refines `paths`. |
| `spiro` | `setSpiroKind`, `releaseSpiro`, and `spiroExtension`. |
| `handleSnap` | Handle snapping every 45°, within 6°, and to the opposite handle. Not in `pathTools`. |

The marks' looks are set through factories on the root: `createCurvatureCombPreset(options)`,
`createPoisePreset(style)`, `createConstraintsPreset(style)`, `createFilletPreset(style)`,
`createPathStructurePreset(style)`, `createHandleSnapPreset(options)`, and `createDrapePreset(options)`, which has no
preset of its own. "Refines `paths`" puts a grip's or widget's press ahead of entering path edit and the marquee.

## Tools

A tool is a declarative shell: it declares bindings to actions and handles nothing itself.

| Tool `id` | Hook | Key | Capability | Binds |
|---|---|---|---|---|
| `anchors` | `anchorsTool` (a value) | A | `anchors.edit` | Nothing. Path edit's ambient bindings take every gesture it leaves; it holds the active slot, and is the tool the `path-edit` mode starts on and Escape returns to. |
| `sand` | `useSandTool({ share? })` | none | `anchors.edit` | A drag to `sand`. |
| `tug` | `useTugTool()` | none | `anchors.edit` | A drag on an anchor, Shift optional, to `tugPath`. |
| `pen` | `usePenTool(options?)` | P | `path.create` | Its own `pen.*` actions. |
| `pencil` | `usePencilTool(options?)` | N | `path.create` | A drag to `insert` with `{ kind: 'pencil' }`. |
| `spiro` | `useSpiroTool(options?)` | Shift+P | `path.create` | Its own `spiro.*` actions. |
| `slice` | `useSliceTool(options?)` | K | `path.edit` | `slice` and its own `slice.*` actions. |
| `snip` | `useSnipTool(options?)` | Y | `shape.create` | A click to `snipPath`; a hover previews. |
| `reach` | `useReachTool(options?)` | Shift+U | `shape.create` | A click to `reachToMeet`. |
| `knead` | `useKneadTool(options?)` | U | `shape.create` | A drag to `knead`. |
| `girth` | `useGirthTool(options?)` | Shift+W | `stroke.edit` | Its own `girth.*` actions. |

| Tool set | Holds |
|---|---|
| `PATH_EDIT_TOOLS` | `anchors`, `sand`, `tug`. |
| `DRAW_TOOLS` | `pen`, `pencil`, `spiro`. |
| `RESHAPE_TOOLS` | `girth`, `snip`, `reach`, `knead`, and `WARP_TOOLS` ([§6.9](09-path-effects-and-warps.md)). |
| `SLICE_TOOLS` | `slice`. |
| `PATH_TOOLS_TOOLS` | All of the above and `shapeBuilder` ([§6.7](07-booleans.md#the-shape-builder-tool)). |

`usePathToolsTools()` answers every tool in `PATH_TOOLS_TOOLS` keyed by `PathToolId`, each its hook with default
options, for `<SceneCanvas tools>`; `usePathEditTools()` the three in `PATH_EDIT_TOOLS`. To configure one, call its
hook and lay that tool over the record. The `pathEdit` preset mounts `anchorsTool` itself.

## Path nodes

| Rule | Source |
|---|---|
| **A node's editable polygon lives in one of two places**: its pose, when the pose is a `PolygonPath` (`kind: 'polygon'`), or `data.path`, a polygon or rect under a rect pose, stored in coordinates of its own. A leaf drawn as its rect pose alone reads as a rect `data.path` the size of its pose and gains a stored one on the first edit. | `classifyPathStorage` |
| **The world path** is the pose itself, or `data.path` with its own bounding box fitted onto the pose box, so a pose resized on its own scales the path, then turned by the pose's `rotation`. | `resolveEditablePathOf`, `pathInPoseBox` |
| **Writing back** stores an edit where the path already lives (`storeEditablePath`); a path command also drops a shape generator and the fields in `GEOMETRY_BOUND_DATA` (`skin`, `constraints`, `warp`, `representation`), which describe geometry it no longer has. | `withShownPath` |
| **A path command's operands** are the operand leaves of kind `'mark'` with an editable polygon, less any in a singular frame, each as a `PathNode` (`id`, `node`, `shown`, `path` in world, `local(worldPose)`). | `operandPathNodes`, `pathNodesOf` |
| **A compound path** is one `PolygonPath` with several subpaths: each `M` opens one and `Z` closes it. | `PolygonPath` |
| **The fill rule** is the path's `fillRule`, `'nonzero'` or `'evenodd'`; `openFill` says whether an open subpath fills. The pen's tool options carry `fillRule`. | `PathFillRule`, `PathOpenFill` |
| **A path drawn from another form** keeps that form on `data.representation` (`PathForm`, named by `kind`). A preset whose extension brings a `PathRepresentation` for the kind makes path edit show and edit the form; without one, path edit edits the drawn path and the edit drops the form. | `representationOf`, `pathEditPathOf` |

`releaseCompound` ("Release Compound Path", Shift+\\, group `path`, `shape.create`) splits each selected path with
more than one subpath into one path per subpath, as one undo step. The pieces take the path's parent, layer, slot,
and paint, each with the per-anchor widths and colors of its own anchors, and are selected. An even-odd hole becomes
a filled path of its own. The path's children are lifted out to its parent above the pieces. A path whose removal
would take a locked node is left whole; `enabled` answers `Locked` when every compound path is.

## Path edit

### Opening and leaving

| Action | Binding | Rule |
|---|---|---|
| `enterPathEdit` ("Edit path anchors") | Double-click on a body (`isBody`), `yields: true`; `eligible: { mode: 'normal' }` | Opens the path under the pointer when it has one; else, when what is under the pointer is selected or nothing is, the first selected node with an editable path. Run from the selection with no point, a selected path effect hiding its path source opens that source. Not applicable when a group above the path claims the double-click, or with no target, so the double-click passes on. |
| `leavePathEdit` ("Leave path edit") | Escape; `eligible: { mode: 'path-edit' }` | With a tool other than the mode's default active, returns to that tool; else closes the path. Disabled when it would do neither. |

The open path is the `editAnchors` dep's `editingId`, an empty string for none. A canvas mounts with a path open
through `<SceneCanvas defaultPathEdit={{ id, anchors? }}>`, read once; `id` must be selected.

### The `editAnchors` dep

Every path-edit action reads the open path through `EditAnchorsDep`. Selected anchors are **flat indices**: anchors
numbered across subpaths in order, the numbering the `anchor:N` affordances carry.

| Member | Meaning |
|---|---|
| `editingId`, `setEditingId(id)` | The open node; `null` or `''` closes it. |
| `getEditablePath(id)` | The committed editable polygon in world, or the form's edit path for a represented node. Ignores previews. |
| `getStorageKind(id)` | `'pose'`, `'data'`, or null. |
| `applyEdit(id, worldPath, label, origins?, select?, anchors?)` | Commits one history entry, finished first by `finishEdit`; one an extension cannot finish commits nothing. `origins` (from `editAnchorSetTracked`) renumbers per-anchor data. The entry carries the anchor selection: `anchors` is the one to leave, and undo puts back the one held before. |
| `editOps?(id, worldPath, label, origins?)` | The same ops unapplied, for a larger batch; `[]` when there is nothing to commit. |
| `finishEdit?(id, worldPath, origins?)` | The edit finished by every extension, with other nodes that move with it, or null. |
| `selectedAnchors`, `setSelectedAnchors(next)` | Cleared whenever `editingId` changes. An edit that renumbers anchors must leave it coherent by passing `applyEdit` its `anchors`, so undo restores it too; the kit's do. |
| `anchorUnder(world)` | The flat index within the `targets.anchorClickPx` kit setting's reach, or -1. |
| `marquee`, `setMarquee(rect)` | The in-flight anchor marquee, for the overlay. |
| `handleLocks?`, `setHandleLocks?(next)` | Locks held for every handle drag; they outlast a change of open path. |
| `store?`, `extensions?`, `selectedMark?`, `setSelectedMark?` | The extension seam ([The extension seam](#the-extension-seam)). |

The keyboard actions here share keys with node-level twins (Delete, the arrows, a drag on empty canvas). Two things
keep them apart: under a mode registry the twins' capabilities are not allowed in `path-edit`, and without one each
path-edit action answers disabled unless a path is open with anchors selected, so the key falls through. Every edit
is disabled when it would change nothing.

### Anchors and handles

| Action | Binding | What it does |
|---|---|---|
| `editAnchors` | Drag on an anchor or handle (`isAnchorOrControl`) | See below. |
| `selectAnchor` | Click; Shift-click (`additive`) | Selects the anchor under the click; Shift toggles it. Off every anchor it selects an extension mark under the click, else a bare click clears the selection. |
| `areaSelectAnchors` | Drag on empty, Shift optional | Marquee: the anchors inside the band are selected live; Shift adds to the selection. Cancel restores it. |
| `deleteAnchors` | Delete, Backspace | Deletes the selected anchors, refitting the curve through each gap, and clears the selection; deletes the selected mark instead when there is one. Disabled for a delete the path refuses, such as one leaving a lone anchor. |
| `nudgeAnchors.up`, `.down`, `.left`, `.right` | Arrows; Shift for the big step | Moves the selected anchors one step (`nudgeDelta`), each key its own undo entry. |
| `setAnchorField` | none (a number field's commit) | Sets one `AnchorField` of the selected anchors to `to` or by `by`: `x`, `y`, or, for a lone anchor, `inX`, `inY`, `inAngle`, `inLength`, `outX`, `outY`, `outAngle`, `outLength`. Angles are degrees counterclockwise from +x as drawn. |
| `retractHandles` | none | Collapses the selected anchors' handles onto them. |
| `makeHandlesSymmetric` | none | Gives each selected anchor equal, opposite handles. |
| `averageAnchors` | Mod+Alt+Shift+J (`axis: 'both'`) | Moves two or more selected anchors to their mean; `axis` `'x'` lines them on one vertical, `'y'` on one horizontal. One variant per axis. |
| `joinAnchors` | Mod+J | Joins the two selected anchors, each an open end: one subpath's ends close it, two subpaths' ends make one. Clears the selection. |
| `setPathStart` ("Make start point") | none | With one anchor selected, makes it its subpath's start: a closed subpath turns; an open one starts only at an end, so its last anchor reverses it. |
| `handleLock.angle`, `handleLock.length` | none | Toggle a lock every handle drag holds ([Aids](#aids)). |

A **drag on an anchor** first settles the selection: a bare press replaces it, Shift toggles the pressed anchor, and
a press on an anchor already in a multi-anchor selection keeps it. It then moves what is selected. The pressed anchor
snaps through the `snap` dep's `point` session; Shift holds it to the axes and diagonals through its press, and Ctrl
suspends the snap. A **drag on a handle** moves that handle, mirroring the opposite one while the anchor is smooth;
Alt breaks the mirror, Shift holds the handle's angle, Mod holds its length, and both freeze it. Modifiers and held
locks are read on every move. Every frame is finished by `finishEdit`, so what an extension keeps true holds while
the drag runs. Under a `pathSymmetry` dep, on a path that is its own image under some of its transforms, every image
of what is dragged follows it (`editedPathSymmetries`).

### Anchor selection

Each runs between gestures, changes only the anchor selection (no undo step), and sits in group `anchorSelection`.

| Action | Key | Selects |
|---|---|---|
| `growAnchorSelection` | ] | Each selected anchor's neighbors as well. |
| `shrinkAnchorSelection` | [ | Less the anchors at the ends of each selected run. |
| `selectEveryNthAnchor` | Alt+N | Every `n`th anchor (default 2, `SELECT_EVERY_NTH_ANCHOR_PARAMS`) along each subpath, from its first selected anchor or its start. |
| `selectCornerAnchors` | Alt+C | Every corner anchor. |
| `selectSmoothAnchors` | Alt+M | Every smooth anchor. |
| `invertAnchorSelection` | Alt+I | The anchors not selected. |

Grow and shrink need a selection. The Alt keys match `code` too, since Alt changes the glyph a key types on a Mac.

### Segments

| Action | Binding | What it does |
|---|---|---|
| `bendSegment` | Drag on a segment (`isSegment`) | The point pressed follows the pointer and the segment's two handles move to carry it; a straight segment becomes a curve. Back on the press point, nothing commits. On a represented path whose `PathRepresentation` has `segmentPress`, the press is the representation's. |
| `insertPathAnchor` | Alt+click on a segment | Inserts an anchor there without changing the shape, and selects it. |
| `cutPathAtAnchor` | Alt+Shift+click on an anchor | Opens a closed subpath at that anchor. Disabled on an open subpath. Clears the selection. |
| `convertSegmentAt` | Shift+double-click on a segment | Flips it between straight and curved. |
| `convertSegments` | Shift+C | Converts the segments whose two ends are selected: `to: 'line'` straightens, `to: 'curve'` adds handles at the thirds keeping the shape, and no `to` curves all when any is straight, else straightens. |
| `addExtremeAnchors` | Alt+X | Splits curved segments at their extremes in `axes` (`'xy'` default, `'x'`, `'y'`), keeping the shape: those with both ends selected, or every one with none selected. New anchors join the selection. |

## Drawing

### The pen

`usePenTool(options)` builds a path click by click. A finished path goes through the `insert` dep as kind `'path'`,
so a consumer shapes the node by overriding that dep ([§6.6](06-making-shapes.md)). Anchors, the rubber band, and the
handles snap through the `snap` dep's `point` sessions about the anchor placed before.

| `UsePenToolOptions` | Default | Meaning |
|---|---|---|
| `autoSelect` | `true` | Select the new node after commit. |
| `autoCommitOnClose` | `true` | Clicking the first anchor commits. Off, the closed subpath stays so another can begin, and Enter, Mod-click, or double-click commits a compound path. Sets the default of the tool option of the same name. |
| `share` | none | Laid over the pen's option shares (`{ fill: null }` keeps its fill its own). Keep it stable. |
| `closeHitRadius` | `targets.penCloseHitPx`, else 8 (`PEN_CLOSE_HIT_PX`) | Screen px around the first anchor that closes. |

| Binding | Action | Rule |
|---|---|---|
| Click, Mod/Shift/Alt optional | `pen.placeAnchor` | A corner anchor. On an open end of another path when nothing is drawn, picks that subpath up to continue it; on an open end while drawing, joins onto it and deletes that node, in one undo step. |
| Mod-click | `pen.finishOpen` | Finishes open; declines with fewer than two anchors, so the click places one. |
| Double-click | `pen.finishOpen` (`viaDoubleClick`) | Finishes open, first taking back what the double-click's second click did. |
| Drag, Shift/Alt/Ctrl optional | `pen.dragHandle` | An anchor with an out-handle at the drag point and its mirror as in-handle. Alt breaks the mirror for the next segment. |
| Enter | `pen.finish` | Commits what is drawn. |
| Escape | `pen.cancel` | Discards it; disabled with nothing drawn, so Escape passes on. Switching tools discards too. |

`PEN_TOOL_OPTIONS` are the shared shape-tool options `fill`, `stroke`, `strokeWidth`, and `fillRule`, plus
`autoCommitOnClose`. `createPenPreviewLayer` draws the draft.

### The pencil

`usePencilTool(options)` (`InsertToolOptions`: `behaviors`, `share`) binds a drag to `insert` with
`{ kind: 'pencil' }`. The trail reaches the `insert` dep as `samples` of `PencilPoint` (`x`, `y`, and `pressure`,
`tiltX`, `tiltY` where the event carried them); the kit's default `insert` dep fits a cubic path through them with
`schneiderFit`. Its options are `stroke` and `strokeWidth` (`PENCIL_TOOL_OPTIONS`).

### The spiro pen

A **spiro** curve is drawn through its on-curve points alone, solved by geom's `solveSpiro`. The node keeps the solved
curve on `data.path` and its points' kinds on `data.representation`.

| Binding | Action |
|---|---|
| Click, Shift optional | `spiro.placePoint`, a `'smooth'` point. |
| Alt-click | `spiro.placePoint` with `kind: 'corner'`. |
| Mod-click, double-click, Enter | `spiro.finish`: an open curve. Clicking the first of three or more points closes it. |
| Backspace | `spiro.removeLast`. |
| Escape | `spiro.cancel`; switching tools discards too. |

`UseSpiroToolOptions`: `autoSelect` (default `true`) and `closeHitRadius` (default the pen's). Fewer than two points
commit nothing. With the `spiro` preset on, path edit edits the points and solves again (`spiroRepresentation`);
`setSpiroKind` sets the selected points' `SpiroKind` (`'smooth'` default, `'g4'`, `'corner'`, `'left'`, `'right'`),
and `releaseSpiro` ("Convert to path") turns the selected spiro curves, or the open one, into ordinary paths. Both are
marked `@experimental`.

## Cutting

| Tool or action | Gesture | What it cuts |
|---|---|---|
| Knife: `useSliceTool`, action `slice` | Drag: a straight cut; Alt-drag: the freehand trail (`cut: 'freehand'`). Clicks place a cut point by point: Enter or double-click commits, Backspace drops the last, Escape discards, a click on the first point closes it into a loop and commits. While points are placed, a drag places one more. | Every path the cut crosses, through `slicePaths`, not only the selection. |
| Snip: `useSnipTool`, action `snipPath` | Click; a hover draws the piece dashed | The piece of the topmost stroke within `radiusPx` (default 6) between the nearest crossings either side, with another outline or itself. A stroke with nothing left is deleted. |
| `cutPathAtAnchor` | Alt+Shift+click in path edit | Opens a closed subpath at an anchor ([Segments](#segments)). |
| `snipAtCrossings` ("Cut at Crossings") | Command | Each selected path wherever another selected path crosses it. Each is replaced in its slot by its pieces, which take its paint and are selected. Needs two selected paths. |

`slicePaths(cut, deps)` is the knife's default commit (`SliceCommit`): it cuts every shown leaf with a path that
stores edits and that `poseDescriptor` can read as a box and rotation, skipping one on a locked layer, one whose
geometry derives from others, and one in a singular frame, and swaps each for its pieces in one batch labeled
"Slice". A piece keeps the source's rotation in its pose where the descriptor can write one. `SliceOptions.commit`
replaces it for both the drag and the point-by-point cut; `requires` then defaults to none rather than
`SLICE_PATHS_REQUIRES`. `UseSliceToolOptions` adds `keybinding` (default `{ key: 'K' }`, `null` omits) and
`closeHitRadius` (default `targets.sliceCloseHitPx`, else 8). `createSliceAction(options)` builds the action alone.
`planSnip(deps, params)` answers what a snip would do, or null.

## Path commands

Each runs on the selected paths as one undo step unless the table says otherwise.

| Action | Label | Key | Params (default) | What it does |
|---|---|---|---|---|
| `joinPaths` | Join | Mod+J | none | One path: closes its one open subpath, or joins the two nearest ends of its open subpaths. Two: joins the nearest pair of ends, one on each, into the first, which takes in the second's other subpaths. Ends that meet merge; ends apart are bridged straight. Disabled in path edit, where `joinAnchors` takes the key. |
| `bridgePaths` | Bridge | Alt+J | `tension` (0.4) | As `joinPaths`, the gap spanned by a curve leaving each end along its heading, each handle `tension` times the gap. |
| `bridgeAnchors` | Bridge anchors | Alt+J | `tension` (0.4) | In path edit, bridges the two selected anchors. Unavailable above 0 on a represented node, which keeps no handles. |
| `averageAnchors` | Average anchors | Mod+Alt+Shift+J | `axis` (`'both'`) | In path edit ([Anchors and handles](#anchors-and-handles)). |
| `simplifyPath` | Simplify | none | `tolerance` (1, `DEFAULT_SIMPLIFY_TOLERANCE`) | Refits each path with as few anchors as keep it within `tolerance` world units, carrying per-anchor widths and colors to the anchors kept. |
| `offsetPath` | Offset Path | none | `distance` (0), `join` (`'miter'`), `miterLimit` (4) | Adds beside each path the outline of what it fills grown by `distance`, shrunk when negative; a grown one goes behind its source, a shrunk one in front. The new paths are selected. Distance 0 makes nothing. |
| `resamplePath` | Resample | none | `count` (0 keeps each path's), `spacing` (0; above 0 overrides `count`), `keepCorners` (`true`), `tolerance` (0.5) | Spreads anchors evenly by arc length, refitting within `tolerance`. |
| `addExtremeAnchors` | Add extremes | Alt+X | `axes` (`'xy'`) | In path edit ([Segments](#segments)). |
| `reversePath` | Reverse path direction | none | none | In path edit, reverses the subpaths holding the selected anchors, or all, and the selection follows its anchors. Otherwise reverses every selected path whole. A closed subpath keeps its start; an open one starts where it ended. |
| `setPathStart` | Make start point | none | none | In path edit ([Anchors and handles](#anchors-and-handles)). |
| `releaseCompound` | Release Compound Path | Shift+\\ | none | [Path nodes](#path-nodes). |

`simplifyPath` and `offsetPath` are ongoing actions built by `createLivePathEditAction(spec)`, so a slider previews
them and commits once: `useOngoingAction('simplifyPath').input({ tolerance })`, then `.commit()`. Cancel leaves the
scene untouched, and the handle's `replay` reruns from the paths as they were at the start. `LivePathEditSpec`
names the `param` the UI drives, which must be a number leaf with a default in `params`, or the factory throws; an
`edit(node, value, params)` answering the new path or null; a `commit` answering ops; and optionally `selectAfter`,
`overlaysSource`, and `anchorData`. `SIMPLIFY_PATH_PARAMS`, `OFFSET_PATH_PARAMS`, `RESAMPLE_PARAMS`,
`ADD_EXTREMES_PARAMS`, and `BRIDGE_PARAMS` are the forms the last-operation panel shows.

`createJoinPathsAction(base, options)` builds a join that spans gaps another way, as `bridgePaths` does; `planJoin`
answers its `JoinPlan` (`keep`, `drop`, `path`, `anchorData`) or null.

## Outlines

| Action | Key | Group | What it does |
|---|---|---|---|
| `createOutlines` ("Create Outlines") | Mod+Enter | `text` | Replaces each operand that has an outline (a text node's glyphs) with path nodes carrying it: one path per paint it wears. |
| `outlineStroke` ("Outline Stroke") | none | `pathfinder` | Replaces each stroked path, or stroked outline, with the region its stroke covers, filled in the stroke's paint; a filled node keeps its fill as a path of its own underneath, and a marker head with a paint of its own becomes paths in it on top. The view's scale goes with it. |

- **The replacement takes the node's slot**, so stacking is unchanged; several paths from one source go in a container
  when the adapter's `createContainerNode` mints one, else flat in that slot. What replaced the operands is selected.
- **All or nothing.** When an outline cannot be built the scene is untouched and the result is
  `{ kind: 'failed', reason: 'outlines', error }` (`NodeOutlineError`). An outline still loading (`pending`, a text
  face parsed on first use) is awaited and the run retried; a failure then is posted through the `notices` dep.
- **The other results** are `{ kind: 'applied', resultIds }`, and `{ kind: 'noop', reason: 'no-outlines' }` or
  `'no-stroke'`.

Both work through a `CreateOutlinesAdapter`, the `createOutlinesAdapter` dep. The `outlines` preset publishes
`createSceneOutlinesAdapter` over the canvas's scene (`useCreateOutlinesAdapterDepSource`); `useCreateOutlinesAdapter`
replaces it and does nothing outside a `<DepRegistryProvider>`.

| `CreateOutlinesAdapter` member | Meaning |
|---|---|
| `getSelection()` | The ids acted on when none are given. |
| `getOutline(id)` | The node's `NodeOutline`, or `undefined` for none. |
| `getWorldPath?(id)`, `getPaint?(id)` | A path node's world path and paint; Outline Stroke passes over a path node lacking either. |
| `getStrokeFrame?(id)` | The matrix from the frame the stroke is drawn in to world, or null; absent, every stroke is outlined in world. |
| `getLocalPath?(id)` | A path node's path before that frame turns it; with it, an aligned stroke on a turned rect is outlined as it is drawn. |
| `createPathNode(path, sourceId, spec)` | Mint one path, `path` in world, wearing the `OutlinePathSpec`'s fill and stroke under its `parent`. Anything else of the source worth keeping is the adapter's to copy. |
| `createContainerNode?(sourceId, { parent, bounds })` | Mint the container for a source's several paths; absent, they are laid flat. |
| `getNode`, `getParent`, `getChildren` | The tree, and the whole node a delete captures. |
| `applyOps?`, `setSelection?`, `insertNode?`, `removeNode?` | The commit and its fallbacks. |

`applyCreateOutlines(adapter, ids?)` and `applyOutlineStroke(adapter, opts?, ids?)` are the pure functions;
`runCreateOutlines` adds the wait and the warning.

## Shaping tools

| Name | Action | Gesture | Params (default) | What it does |
|---|---|---|---|---|
| Sand | `sand` | Brush, through `useSandTool` in path edit | `radiusPx` (12, `SAND_RADIUS_PX`), `tolerance` (1) | Gathers the anchors a round brush passes over and refits each unbroken run as one span at `tolerance`, so only anchors the shape does not need go. Clears the selection. |
| Tug | `tugPath` | Drag an open end, through `useTugTool` | `mode` (`'tangent'`; `'curvature'`, `'eased'`) | Grows the path from that end straight on, along an arc of the bend it has, or easing out of it; dragging back shortens it along itself. Shift flips tangent and curvature. A drag on any other anchor falls through to `editAnchors`. |
| Reach | `reachToMeet` | Click, through `useReachTool`, or a command | `shape` (`'eased'`; `'straight'`), `easeTurn` (π/6), `radiusPx` (6) | Carries open ends on until each meets a stroke. From a click, the end nearest it of the topmost stroke within `radiusPx`; in path edit, the selected ends or all; else every open end of the selected paths. An end that meets nothing stays. |
| Knead | `knead` | Brush, through `useKneadTool` | `radiusPx` (40), `strength` (0.6) | Pushes the outline under a round brush along with the pointer, most at its center, none at its rim, adding anchors where a long segment must bend. The brush meets the outline as drawn: a corner it pushes becomes plain curves, and the others keep their radius. Acts on the selected paths and text, or every unlocked, shown one with none selected; a text node is converted to outlines when the brush first meets it. |
| Bridge | `bridgePaths`, `bridgeAnchors` | Alt+J | `tension` (0.4) | [Path commands](#path-commands). |
| Drape | none (an extension) | Every anchor drag, once added | `DrapeOptions` | [Aids](#aids). |
| Fairing | `fairAnchors` | Command | none | Makes the selected smooth anchors, or all with none selected, curvature-continuous by their handle lengths. |
| Poise | `poiseHandles` | Drag a poise grip | none | Scales both handles of a curved segment together, each along its own direction, so the segment fills out toward its corner or flattens toward its chord. A length lock in force holds it still. |
| Equalize | `equalizeHandles` | Double-click a poise grip | none | Gives both handles the same proportion of the way to that corner. |

Sand, Tug, and Knead are ongoing: one undo step per stroke, which the last-operation panel replays from the stroke's
samples with new params. Sand's and Knead's brush size and strength are their tool options (`SAND_TOOL_OPTIONS`,
`KNEAD_TOOL_OPTIONS`), stepped by `[` and `]` and Shift with them; a `share` option links the size to other brushes
([§6.15](15-brushes-and-tool-options.md)). Radii are screen pixels, so a brush covers the same
part of the canvas at every zoom. Poise grips are the `poise:N` affordances, N the flat index of the anchor the
segment starts at; they show and take presses only while chrome shows `path-edit.poise`, and not where they lie wholly
under the path's anchors and handles, which leaves the line alone drawn.

`UseKneadToolOptions` takes `keybinding` (default `{ key: 'U' }`) and `share`. `useSnipTool` and `useReachTool` take
`StrokeClickToolOptions`: `keybinding`, and `radiusPx`, a number or a thunk read on every click (default 6).

## Aids

| Aid | Turned on by | Options (default) | Rule |
|---|---|---|---|
| Curvature comb | `curvatureComb`; drawn while chrome shows `path-edit.comb`, off by default; `pathEdit.show.comb` toggles it | `PathEditCombOptions`: `scale` (2000, tooth length times radius), `samplesPerSegment` (24, at most 256), `color`, read every frame | A tooth on each curve as long as the curve is tight there, and a line through the tips. |
| Direction arrows | `pathStructure`; `path-edit.direction`, off by default; `pathEdit.show.direction` | `PathDirectionStyle`: `color` (`#e8590c`), `arrowPx` (9), `ringPx` (8) | An arrow at the middle of every segment and a ring round each subpath's start anchor. |
| Poise lines | `poise`; `path-edit.poise`, off by default; `pathEdit.show.poise` | `PathEditPoiseStyle`: `color` (`#9b6bd6`), `gripFill` (`#ffffff`), `gripRadiusPx` (4) | A line between each curved segment's handle tips, with its grip. |
| Handle locks | `handleLocks`: `handleLock.angle` ("Hold handle angle"), `handleLock.length` ("Hold handle length") | The `handleLock` param of `editAnchors` (`'angle'`, `'length'`, or null) is where they start | Each toggles the `editAnchors` dep's `handleLocks`; the drag holds them on top of the modifiers. Disabled without `setHandleLocks`. |
| Handle snapping | `createHandleSnapPreset(options)` or `handleSnap` | `HandleSnapOptions`: `angleStep` (45°; 0 turns steps off), `reachRad` (6°, read as the drag starts), `opposite` (`true`) | A handle drag runs a `'handle'` snap session in polar terms about its anchor; its angle snaps to the steps and to the line through the anchor's other handle, which wins a tie, and its length is kept. A thunk is read every move; null from it leaves the handle unsnapped. |
| Drape | `createDrapePreset(options)`, a thunk read as each anchor drag starts | `DrapeOptions`: `radiusPx`, `falloff` (`'smooth'`; `'linear'`, `'sharp'`), `onRadius` | Anchors near the dragged ones follow by a falloff of their distance along the path, drawn as a band. The wheel scrubs the radius mid-drag (2 to 4000 px), reported through `onRadius`. Null leaves the drag hard. |

`pathEditAidsSchema` is a prefs group of four booleans, `direction`, `comb`, `poise` (all `false`), and `fillets`
(`true`); `pathEditAidsVisibility(aids)` turns its values into chrome rules for a canvas's `chromeVisibility`, by
`PATH_EDIT_AID_CHROME_IDS`. Each `pathEdit.show.*` toggle (group `pathOverlays`, built by
`createOverlayToggleAction`) flips its chrome rule between `always` and `never` through the `chromeRules` dep;
`overlayShown(rules, chromeId)` answers whether a rule leaves it shown.

## Constraints

A **path constraint** is a geometric relation among a path's anchors that every later edit keeps. A node keeps its
list as `data.constraints` (`constraintsOf(data)`), numbered by flat anchor index and solved in the frame its polygon
is drawn in, so `horizontal` on a rotated `data.path` node turns with it (`constraintAxisOf`).

| Action | Binding | What it does |
|---|---|---|
| `constrainAnchors` | none; one variant per kind | Adds the constraints `{ kind, length? }` makes of the selected anchors, in the order they were selected (`constraintsForAnchors`). The path moves the least that makes every one hold; one that conflicts is kept, unsolved, and shown as a conflict. |
| `unconstrainAnchors` | none | Removes the constraints whose anchors are all selected, only of `kind` when given. |
| `deleteConstraint` | none; Delete reaches it through `deleteAnchors` | Deletes the selected constraint mark. |
| `linkAnchor` | Alt-drag on an anchor | Moves the anchor as `editAnchors` does; released within `reachPx` (6) of another node's anchor or segment, it lands there and a link node ties it, `coincident` or `onPath`, in the same undo step. `layer` names the link's layer (default the first annotation layer, else the node's). |

| `PathConstraintKind` (label) | What the selected anchors make |
|---|---|
| `horizontal`, `vertical`, `coincident` | One per consecutive pair. |
| `length` | One per consecutive pair, holding `length` or the pair's length now. |
| `parallel`, `perpendicular`, `equalLength` | Three anchors as two segments sharing the middle one, or four as two pairs. |
| `fixed` | One per anchor. |
| `tangent` | One per anchor with both handles. |
| `onPath` (On path) | Three anchors: the first held on the segment the other two end. |

`CONSTRAINT_KIND_LABELS` holds the labels. The constraints extension draws each constraint's mark in
the theme's `canvas-constraint` color, or `canvas-constraint-conflict` for one that cannot hold, lets a click within 8 screen px select
one, and finishes every edit so the list holds; `setConstraints(dep, list, label)` commits a list as an edit
of the open path and answers the indices in conflict, or `null` when it was not stored: the canvas has no constraints
extension, or another refused the edit. A **constraint link** is a node of its own: its `dependsOn` names the
nodes it ties, and `data.constraintLink` holds one constraint numbered over their anchors one after another. It is
saved and undone with the scene, is deleted with a node it ties, draws nothing, and takes no clicks. An edit of a
linked node solves every node the links reach, and is refused where it would renumber or drop a locked link; a move, resize, rotate, flip, or nudge carries the linked nodes along.
`createConstraintLinkMarks` marks broken links wherever they are.

## Fillets

A **fillet** cuts a corner anchor in a `corner-shape` (a `CornerShape`: a keyword or a superellipse parameter) to a
radius, kept on the path's `corners` by flat anchor index.

| Action | Binding | Params (default) | What it does |
|---|---|---|---|
| `editFillet` ("Fillet radius") | Drag a corner widget (`fillet:N`) | `shape` (`'round'`, `DEFAULT_FILLET_SHAPE`) | The drag along the corner's bisector sets the radius, clamped to the room the neighboring corners leave. Pressing a selected anchor's widget sets every selected corner. A corner with no shape yet takes `shape`. |
| `setFillets` | none (a panel's action) | `shape`, `radius` | Sets the selected corners' shape, radius, or both; each is kept when absent, except that a shape given to a sharp corner also gives it a radius. |
| `cycleFillet` ("Next fillet shape") | none | `share` (0.25, `DEFAULT_FILLET_TRIM_SHARE`) | Steps every selected corner to the keyword after the first one's shape, keeping radii; a sharp corner gets `share` of its room, as far as the cuts beside it leave it. |

The keywords (`FILLET_SHAPE_OPTIONS`) are `square`, `squircle`, `round`, `bevel`, `scoop`, and `notch`. A radius
asked for is stored as it is drawn: two targets on one edge split it by what each can take. Every other corner keeps the
cut it draws, and a neighbor that stores a larger radius than it draws has it lowered only where it would otherwise
grow. The widgets (`FilletWidgetStyle`: `fill`, `stroke`, default path edit's anchor colors) stand
`FILLET_WIDGET_STANDOFF_PX` (14) screen px inside each corner, show while chrome shows `path-edit.fillets`, which is
on by default, and are skipped on anchors too flat to turn, where they crowd together on screen, and where they lie
wholly under the path's anchors and handles. `useFilletControls(scene, selection)` drives a corner panel from
`FILLET_CONTROLS`, writing through `setFillets`; a `PathEditStore` serves as its `selection`.

## Stroke width

`useGirthTool(options)` shapes a stroke's width along its length into the stroke's `vertexWidths`
([§2.2](../02-foundations/02-paint-and-stroke.md)), by dragging the stroke's edges.

| Binding | Action | Rule |
|---|---|---|
| Hover, leave | `girth.hover`, `girth.unhover` | Marks the grab point on the edge near the pointer and the width point a press there moves. |
| Drag, Shift/Alt optional | `girth.drag` ("Stroke width") | Moves the grabbed edge along the path's normal, the other mirroring it so the width stays centered; inward pinches it, down to zero. A press between anchors inserts one, keeping the shape. With `oneSided`, or Alt flipping it, only the grabbed edge moves, writing a `{ left, right }` pair. |
| Alt-click | `girth.clear` | Clears the width point, which then takes the stroke's own width. |

`reachPx` (default 6, `DEFAULT_GIRTH_REACH_PX`) is how near the edge a press takes hold, and how near an anchor along
the path it takes that anchor rather than inserting one; given to the hook it wins over the panel's. The last stroke
touched shows its anchors, with a line across the stroke at each that has a width. Each drag is one undo entry.

## The extension seam

A **path-edit extension** adds to path edit without path edit knowing it. A preset carries its extensions as
`FeaturePreset.pathEdit`, and core consults them in preset order. Every member of `PathEditExtension` is optional but
`id`, which names it as a mark's owner and is unique per canvas.

| Member | Called | Answers |
|---|---|---|
| `marks(ctx)` | Every frame the overlay paints | Draw commands in screen space, under the anchor markers. `ctx.isVisible(chromeId)` gates them. |
| `parts(target)` | On a press | Grabbable points (`PathEditPart`: `x`, `y`, `hitKind`, `chromeId?`, `hitRadiusPx?`, `standoff?`), pressed ahead of segments and behind anchors; a press routes as an affordance of kind `hitKind`. `target.scale` and `target.anchorHitPx`, which `marks` is given too, tell where on screen the anchors would take the press instead. |
| `markAt(target, toScreen, screen)` | When a click misses every anchor | The index of its mark there, or -1. |
| `deleteMark(target, index, store, edit?)` | On Delete with its mark selected | Commits the removal through `store`, or `edit` where every extension must finish it. |
| `drag(start)` | Once, at an anchor or handle press | Its share of the drag (`PathEditDrag`: `weights`, `handle`, `wheel`, `overlays`, `end`), or null. With any `weights`, the drag moves anchors by the largest share given and moves no symmetric images. |
| `finishEdit(node, worldPath, origins?, ctx?)` | On every commit and every frame of an edit | `FinishedPathEdit` (`path`, `data?`, `others?`), or null to refuse the edit. |
| `finishTransform(ctx)` | On a whole-node move, resize, rotate, flip, or nudge | Other nodes the transform changes, or null to refuse it. |
| `representation` | When a node's `data.representation` is of its `kind` | How path edit reads and writes that form ([Path nodes](#path-nodes)). |

The shipped extensions: `createCombExtension`, `createDirectionExtension`, `createPoiseExtension`,
`createFilletWidgetsExtension`, `createConstraintsExtension`, `createHandleSnapExtension`, `createDrapeExtension`, and
`spiroExtension`. `createPathEditPreview` and `finishPathEditFrame` are what an ongoing action reshaping the open path
uses to preview a frame as committing it would store it.

### Hosts

A **path-edit host** (`PathEditHost`, `<SceneCanvas pathEdit>`) holds which path is open, and optionally its anchor
selection, outside the canvas. Without one the canvas keeps its own.

| Function | Answers |
|---|---|
| `createPathEditHost(opts?)` | A `PathEditStore`: a host that owns the open path and the anchor selection and says when either changes, with `editablePath(id)` reading the canvas's path for a panel. |
| `createMachinePathEditHost(machine, opts?)` | The same over a mode machine: the open path is the path-edit mode's target, so opening a path enters the mode and closing it exits. |
| `usePathEditMode(scene, opts?)` | `{ machine, modes, pathEdit }` for `<SceneCanvas modes pathEdit>`: a mode machine on the scene's history (`useModeMachine`) and a machine host on it, so a path's edits undo as the mode says. |

| `PathEditHostOptions` | Default | Meaning |
|---|---|---|
| `id` | none | The path open at the start; ignored with `target`. |
| `anchors` | none | Flat indices selected at the start. |
| `modes` | none | A registry (`PathEditModes`) that makes path edit a mode: a path counts as open only while it is in `mode`, opening one enters it, and closing leaves for `exitMode`. A mode left another way keeps its target. |
| `mode` | `'path-edit'` | The path-edit mode's id, as `@weasel-js/modes`' `PATH_EDIT`. |
| `exitMode` | `'normal'` | Where closing the path leaves the registry. |
| `target` | none | A `PathEditModeTarget` (`get`, `open`, `close`) that holds the open path instead. `modes` then needs no `setMode` (`PathEditModeReader`), so a mode machine's registry fits. |
| `editable` | every id | Whether an id has anchors to edit; the mode can sit on one that has none, and then no path is open. |

`usePathEditMode` adds `id` (opens in the path-edit mode on it), `definitions` (default `DEFAULT_MODES`), and
`journalSoftModes` (default true); `editable` and `journalSoftModes` are read as of the last render, the rest at
mount. Two types are named `PathEditStore`: path-tools' host interface above, and core's commit function on the
`editAnchors` dep.

## Which gesture does what

A path operation carries the tag `path` and one naming its gesture family (`pathOperationTags(family)`, from
`PATH_GESTURE_TAGS`), so a tool can gather operations sharing a gesture with `actionsTagged`.

| Family | Tag | Operations on this page |
|---|---|---|
| A drag on the path's anchors, handles, or segments, in path edit | `path-drag` | `editAnchors`, `linkAnchor`, `bendSegment`, `areaSelectAnchors`, `tugPath`, `poiseHandles`, `editFillet`. The `handleLock.*` toggles, `constrainAnchors`, and `unconstrainAnchors` carry it too. |
| A click on a path | `path-click` | `selectAnchor`, `insertPathAnchor`, `cutPathAtAnchor`, `convertSegmentAt`, `equalizeHandles`, `snipPath`, `reachToMeet`, `slice`. |
| A brush stroke over a path | `path-brush` | `sand`, `knead`. |
| Handles on the box around the selected paths | `path-box` | None. |
| A command on the selection | `path-command` | `deleteAnchors`, `setAnchorField`, `retractHandles`, `makeHandlesSymmetric`, `fairAnchors`, `averageAnchors`, `joinAnchors`, `bridgeAnchors`, `joinPaths`, `bridgePaths`, `snipAtCrossings`, `releaseCompound`, `simplifyPath`, `offsetPath`, `resamplePath`, `addExtremeAnchors`, `setPathStart`, `reversePath`, `convertSegments`, `setFillets`, `cycleFillet`, the anchor-selection commands, `setSpiroKind`, and `releaseSpiro`. |

Carrying no tag: `enterPathEdit`, `leavePathEdit`, the anchor nudges, `deleteConstraint`, `createOutlines`,
`outlineStroke`, the `pathEdit.show.*` toggles, and the `pen.*`, `spiro.*`, `slice.*`, `snip.*`, and `girth.*` actions.

On the open path an anchor's or handle's affordance comes before an extension's part (a poise grip, a fillet
widget), which comes before a segment. The drag bindings on a part or a segment tie the marquee's `empty` and move's
`selected-body` on specificity and register ahead of the marquee; move turns path-edit presses down itself. Keys
bound with `phase: BETWEEN_GESTURES` do not fire while a gesture is in flight.

## Read from

`packages/path-tools/src/` (`index.ts`, `presets.ts`, `pathsPreset.ts`, `featurePresets.ts`, `groups.ts`,
`toolSets.ts`, `kitSettings.ts`, `actionParamSchema.ts`, and `package.json`); `pathEdit/` (`enterPathEdit.ts`,
`leavePathEdit.ts`, `anchorsTool.ts`, `anchorEditing.ts`, `anchorHandles.tsx`, `anchorFields.ts`, `anchorJoin.ts`,
`anchorNudge.ts`, `bendSegment.ts`, `insertPathAnchor.ts`, `aidSettings.ts`, `pathEditMarks.ts`,
`editAnchors/editAnchors.ts`, `editAnchors/handleDrag.ts`, `editAnchors/handles.ts`, `editAnchors/preview.ts`);
`anchorSelect/anchorSelect.ts`; `segmentType/convertSegments.ts`; `pen/` (`usePenTool.ts`, `penActions.ts`,
`penOptions.ts`, `penJoin.ts`, `penContinuation.ts`, `penPreviewLayer.ts`); `pencil/usePencilTool.tsx`; `spiro/`
(`index.ts`, `useSpiroTool.ts`, `spiroPreset.ts`, `spiroCommands.ts`); `slice/` (`slice.ts`, `slicePaths.ts`,
`useSliceTool.ts`); `snip/` (`snip.ts`, `useSnipTool.ts`); `shared/strokeClickTool.ts` and `scenePaths.ts`;
`pathCommands/` (`cutJoin.ts`, `simplifyOffset.ts`, `livePathEdit.ts`, `releaseCompound.ts`); `resample/resample.ts`;
`extremes/addExtremes.ts`; `pathStructure/` (`pathStructure.ts`, `directionMarks.ts`); `outlines/`
(`createOutlines.ts`, `createOutlinesAction.tsx`, `outlineStroke.ts`, `outlineStrokeAction.tsx`,
`useCreateOutlinesAdapter.ts`, `sceneOutlinesAdapter.ts`); `sand/`, `tug/`, `reach/`, `knead/` (each action file and
tool hook); `bridge/bridge.ts`; `drape/drape.ts`; `fairing/fairing.tsx`; `poise/` (`poiseHandles.ts`,
`poiseMarks.ts`); `comb/comb.ts`; `handleLocks/handleLocks.tsx`; `handleSnap/handleSnap.ts`;
`overlays/showOverlay.ts`; `constraints/` (`anchorConstraints.ts`, `pathConstraints.ts`, `constraintsExtension.ts`,
`constraintLinks.ts`, `linkAnchor.ts`); `fillet/` (`filletCommands.ts`, `editFillet.ts`, `filletWidgets.ts`,
`cornerRadii.ts`, `filletControls.ts`, `useFilletControls.ts`); `girth/` (`index.ts`, `useGirthTool.ts`,
`girthActions.ts`, `widthEdit.ts`); `host/` (`createPathEditHost.ts`, `createMachinePathEditHost.ts`,
`usePathEditMode.ts`). In core: `interactions/actions/depTypes/editAnchorsDep.ts`, `interactions/actions/edit-anchors/params.ts`,
`interactions/actions/pathGestureTags.ts`, `interactions/actions/pathCommands/pathNodes.ts`,
`domains/paths/pathEditExtension.ts`, `domains/paths/pathRepresentation.ts`, `domains/paths/editablePath.ts`,
`domains/snap/roles.ts`, `canvas/SceneCanvas/pathEditHost.ts`, and the path-edit lines of `canvas/SceneCanvas/props.ts`.
In geom: `path.ts`, `paths/anchorFields.ts`, `paths/spiro.ts`, `paths/drape.ts`, and `paths/segmentType.ts`. In
modes: `presets/default.ts`. In paint: `paint.ts`, for `DEFAULT_MITER_LIMIT` (2026-12-13).

Not yet covered here, and still to be read from the source: the pen's snapping and join rules in detail
(`penTrail.ts`, `penCommit.ts`, `penTargets.ts`); the spiro form and its markers (`spiroShape.ts`,
`spiroRepresentation.ts`, `spiroMarkers.ts`); how path edit hit-tests and draws its anchors in core
(`usePathEdit.ts`, `affordanceAt.ts`); `pathSymmetry` as a dep; the constraint solver and link frames in geom; the
fillet controls' encoding (`filletControlsState`, `filletControlsParams`); and the Girth focus and overlay
(`girthOverlay.ts`).
