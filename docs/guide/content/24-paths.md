# 24. Paths

Every node in Stoat has been a box with a painter. A **path** is an outline held as data: straight and curved
segments the kit can paint, hit-test, measure, cut, and edit point by point. This chapter covers a path as a value,
a path as a node, the pen, and path edit, then surveys the rest of `@weasel-js/path-tools`. Its example leaves
Stoat for a small app of its own, and Chapter 25 picks Stoat up again where Chapter 23 left it.

```weasel-embed
chapter: 24
height: 560
```

Double-click the connector and its anchors appear, each with a handle. Drag a handle, or drag the curve itself to
bend it. Alt-click the curve to add an anchor, and press Delete to remove it. Press P for the pen: click for a
corner, drag for a curve, and press Enter to finish. The readout under the canvas is the selected path as the
scene holds it.

## Path geometry

A `Path` is a value from `@weasel-js/geom`. It is a `RectPath`, which is four numbers, or a `PolygonPath`: a list
of commands over a flat array of coordinates, with a fill rule. The commands are SVG's `M` (move), `L` (line), `C`
(cubic), `Q` (quadratic), and `Z` (close). Each `M` opens a **subpath**, so one path can hold several outlines,
such as a ring and its hole. A path carries no frame of its own: its coordinates mean what its holder says, and
the functions below answer in the same units. A built path is never written in place. An edit makes a new path,
which lets the kit cache a path's hit tests, length table, and mesh by the object.

| To | Use |
|---|---|
| Read SVG path data, or write it | `pathFromD(d)`, `pathToD(path)` |
| Build one in code | `new PathBuilder()` with `moveTo`, `lineTo`, `curveTo`, `close`, and `build`, or a constructor: `rectPath`, `ellipsePath`, `polygonFromPoints`, `starPath` |
| Measure it | `boundsOfPath(path)`; `measurePath(path)`, with its `length`, the station `at(s)`, and the station `nearest(p)` |
| Sample it | `pointAlongPath(path, t)`: the point and unit tangent at fraction `t` of the length |
| Split it | `splitSubpaths(path)`: one path per subpath |
| Hit-test it | `pathContainsPoint(path, x, y)` for the fill, `strokeHitTest(path, x, y, threshold)` for the outline |
| Fit one through sampled points | `schneiderFit(samples, tolerance)` |

Core re-exports the type and all of these but `strokeHitTest` and `schneiderFit`, which come from geom itself.
Lengths and points along a path are exact. Hit tests and headings work on the path **flattened** into straight
pieces, never farther from the curve than `flattenTolerance` units, 0.5 unless the call says otherwise.

An editor works on a path as **anchors**. `pathToAnchors(path)` gives each subpath as a list of points on the
outline, each with an optional `inHandle` and `outHandle`: the control points of the segments on either side. A
segment with no handle at either end is straight. geom's `anchorsToPath` is the way back, and `countPathAnchors`
counts them. The example's readout runs these functions on the selected node's path (the open path when it is among
the selected nodes, whose anchors the canvas then shows, and otherwise the first selected), and shows the answers in
the kit's `DetailList`, a list of names and values:

```tsx
--8<-- "stoat/src/steps/24-paths/PathReadout.tsx:path-readout"
```

[Geometry](reference/02-foundations/01-geometry.md#paths) lists every constructor, measure, and hit test.

## A path as a node

A node keeps its path in its data or as its pose, and the kit paints, picks, and edits both.

| | The path in `data.path` | The path as the pose |
|---|---|---|
| The node | A rect pose, with the path beside the paint in `data`. | `pose` is the `Path`, and the scene's pose type is `Path`. |
| Where the outline is drawn | The path's own bounding box is fitted to the pose's box, then turned by the pose's `rotation`. | Where its coordinates say. |
| A move | Writes the pose's `x` and `y`. | `translatePath`. |
| A resize | Writes the pose's box, and the path stretches with it. | `transformPath`, under the map from the old bounds to the new. |
| A rotate | Writes `rotation`. | Leaves the node out: a path pose holds no turn. |
| Path edit | Stores the new path and refits the pose to its bounds. | Replaces the pose. |
| Made by | `pathNode`, the pen, the pencil, and the kit's shape tools. | The app. |

The first form is the one to reach for: the node is still a box to everything that reads boxes, so Chapter 22's
actions and Chapter 23's layouts treat it as one. `pathNode(id, d, data?, place?)` builds it from a path or from
SVG path data, posed at the path's bounds. The example's scene is built with it:

```ts
--8<-- "stoat/src/steps/24-paths/document.ts:link-d"
```

Chapter 2's default painter draws both forms from `fill` and `stroke`. A press is tested against what a path
paints: its fill where it has one, and the reach of its stroke. The connector has no fill, so only a press on its
line picks it. A node the default painter draws as a plain rectangle counts as a path too: path edit reads it as
the rect it draws, and stores a path on it at the first edit.

A path pose suits a scene whose shapes are all free outlines in one frame. Such a scene names
`IDENTITY_POSE_COMPOSITION` (Chapter 5) as its `composition`, and the canvas's default pose descriptor answers for
its poses through `pathPoseDescriptor`, the right-hand column above.
[Pose descriptors](reference/03-the-scene/06-pose-descriptors.md#shipped-descriptors) has it beside the rect one.

## Drawing

The **pen** builds a path an anchor at a time, and shows the path so far as a draft over the canvas.

| Input | What the pen does |
|---|---|
| Click | Places a corner anchor. On the open end of another path, with nothing drawn yet, it picks that path up and carries on from its end. |
| Drag | Places an anchor with a handle at the pointer and its mirror behind. Alt breaks the mirror, and Shift holds the angle. |
| Click on the first anchor | Closes the path and commits it. |
| Enter, Mod-click, or double-click | Commits the path open. |
| Escape, or a switch to another tool | Discards the draft. |

The pen does not add the finished path to the scene itself. It hands it to the `insert` dep as the kind `'path'`,
the dep Chapter 16's box tool drew through, so an app that wants its own node for a drawn path sources that dep.
The kit's default makes the `data.path` form, painted as the pen's tool options say, with no fill on an open
path, and the pen selects the new node. Each anchor snaps through Chapter 19's sessions.

The **pencil** is a drag bound to the kit's `insert` action with the kind `'pencil'`. The pointer's trail reaches
the dep as samples, and the default dep fits cubics through them with `schneiderFit`. Both tools are hooks, as
every path-tools tool but `anchors` is: each returns a tool for `<SceneCanvas tools>`, which mounts it beside the
tools the presets bring.

```tsx
--8<-- "stoat/src/steps/24-paths/Paths.tsx:paths-editor"
```

## Editing

**Path edit** is a state of the canvas: one path is open, its anchors and handles are drawn over it, and presses
on them are path edit's. A double-click on a path opens it (`enterPathEdit`), and Escape closes it. The path stays
open only while its node is selected. Every binding below is ambient (Chapter 16), so the Select tool edits an
open path without a tool change, and on this canvas each edit is one undo entry.

| Gesture on the open path | Action | What it does |
|---|---|---|
| Drag an anchor | `editAnchors` | Moves it, and every other selected anchor with it. Shift holds the move to the axes and diagonals. |
| Drag a handle | `editAnchors` | Moves it, and mirrors the opposite handle while the anchor is smooth. Alt breaks the mirror. |
| Click, or Shift-click, an anchor | `selectAnchor` | Selects it, or toggles it. A click off every anchor clears the anchor selection. |
| Drag from empty canvas | `areaSelectAnchors` | A marquee over the anchors. |
| Drag a segment | `bendSegment` | The point pressed follows the pointer, and the segment's two handles move to carry it. |
| Alt-click a segment | `insertPathAnchor` | Adds an anchor there without changing the shape, and selects it. |
| Alt+Shift-click an anchor | `cutPathAtAnchor` | Opens a closed subpath at that anchor. |
| Delete | `deleteAnchors` | Removes the selected anchors and refits the curve through each gap. With none selected, the key deletes the node. |
| An arrow key | `nudgeAnchors.*` | Moves the selected anchors a step. With none selected, the key nudges the node. |

The open path and the **anchor selection**, a set of anchor indices counted across subpaths, are path edit's
whole state. The canvas keeps both unless it is handed a host through `pathEdit`. The example makes one with
`createPathEditHost()` so the readout can show them; the host is a store, with `editingId()`,
`selectedAnchors()`, and `subscribe`. Commands that grow, shrink, invert, and filter the anchor selection come
with the `anchorSelection` preset. A handle turns freely under the pointer: the `handleSnap` preset catches a
dragged one every 45 degrees and in line with the handle opposite, and `handleLocks` brings a lock on a handle's
angle and one on its length.

On this canvas, path edit is only that state. Under a mode registry (Chapter 29) it is a mode as well, which
starts on the `anchors` tool, a tool that binds nothing and holds the active slot, allows only tools that edit
anchors, and takes down the selection's resize and rotate handles. Without one, the handles of
`presets.transform` would stay up over an open path's anchors, which is why the example leaves that preset out.
[Path edit](reference/06-editing/08-paths.md#path-edit) has every action and modifier, and
[Which gesture does what](reference/06-editing/08-paths.md#which-gesture-does-what) the order a press is settled in.

## Commands

A path command acts on the selected paths, or on the open path's selected anchors, as one undo entry.

| Action | Preset | What it does |
|---|---|---|
| `joinPaths` | `paths` | Closes a path's open subpath, or joins the nearest ends of two paths into one. Mod+J. |
| `simplifyPath` | `paths` | Refits each path with as few anchors as stay within `tolerance` of it. |
| `offsetPath` | `paths` | Adds, beside each path, its outline grown or shrunk by `distance`. |
| `outlineStroke` | `paths` | Replaces a stroked path with the region its stroke covers, as a filled path. |
| `reversePath` | `pathStructure` | Reverses the direction each path runs; in path edit, the subpaths of the selected anchors. |
| `addExtremeAnchors` | `addExtremes` | In path edit, splits curved segments at their leftmost, rightmost, top, and bottom points. Alt+X. |

`simplifyPath` and `offsetPath` are ongoing actions (Chapter 14), so a slider previews a value and commits once,
and Chapter 21's last-operation panel reruns either with new params. A control holds one through Chapter 22's
`useOngoingAction`; `trigger` runs immediate actions only.
[Path commands](reference/06-editing/08-paths.md#path-commands) has the params and the rest of the commands.

## Cutting and combining

| Piece | From | What it does |
|---|---|---|
| The knife, `useSliceTool` | path-tools | A line dragged across the canvas cuts every path it crosses. K. |
| Snip, `useSnipTool` | path-tools | A click removes the piece of a stroke between the crossings on either side of it. Y. |
| `snipAtCrossings` | `paths` | Cuts each selected path wherever another selected path crosses it. |
| The pathfinder actions | `presets.pathfinder`, in `presets.draw` | Unite, intersect, subtract, exclude, divide, crop, trim, and merge the selected shapes. |
| The Shape Builder, `useShapeBuilderTool` | path-tools | Works on the regions the selected outlines cut each other into: a click or a drag across regions unites them, and with Alt deletes them. Shift+M. |

[Cutting](reference/06-editing/08-paths.md#cutting) covers the first three, and
[Booleans](reference/06-editing/07-booleans.md#pathfinder) the pathfinder and the Shape Builder.

## Shaping tools

These tools reshape a path without naming an anchor. Sand, Tug, Reach, and Knead each have a preset of the tool's
name that brings its action, and the warps come with `warp`.

| Tool | Gesture | What it does |
|---|---|---|
| Sand | A brush, in path edit | Removes the anchors under the brush that the shape does not need. |
| Tug | A drag on an open end | Grows the path from that end, straight on or along its bend, or shortens it. |
| Reach | A click near an open end | Carries the end on until it meets a stroke. Shift+U. |
| Knead | A brush | Pushes the outline under the brush along with the pointer. U. |
| The warps | A drag on a box's corners, a mesh's points, or pins | Bend the selected paths as a whole. |

[Shaping tools](reference/06-editing/08-paths.md#shaping-tools) has each tool's params, and
[Path effects and warps](reference/06-editing/09-path-effects-and-warps.md#warp-tools) the warps.

## Stroke width along a path

A stroke's `width` is one value for the whole line. Its `vertexWidths` holds a width for each anchor, and the
painter tapers the stroke between them. The Girth tool (`useGirthTool`, Shift+W) edits them on the canvas: a drag
on a stroke's edge widens or pinches it there, adding an anchor when the press falls between two.
[Stroke width](reference/06-editing/08-paths.md#stroke-width) has the tool, and
[Paint and stroke](reference/02-foundations/02-paint-and-stroke.md#stroke-style) the field.

## Taking it on

Path tools arrive the way Chapter 17's presets do: presets for `features`, and tools for `tools`.

| Preset, from `@weasel-js/path-tools/presets` | Brings |
|---|---|
| `paths` | Path edit and its keys, the `anchors` tool, `joinPaths`, `simplifyPath`, `offsetPath`, `snipAtCrossings`, `releaseCompound`, `createOutlines`, and `outlineStroke`. |
| A family preset: `sand`, `tug`, `knead`, `snip`, `reach`, `anchorSelection`, `pathStructure`, `addExtremes`, `fillet`, and the rest | One family's actions and marks. Each assumes `paths`. |
| `pathTools` | `paths` and every family except handle snapping, plus Chapter 25's path effects, the warps, and `presets.booleans`. |

The tools come in sets for a palette (Chapter 16): `PATH_EDIT_TOOLS` is `anchors`, `sand`, and `tug`; `DRAW_TOOLS`
is `pen`, `pencil`, and `spiro`; `RESHAPE_TOOLS` is `girth`, `snip`, `reach`, `knead`, and the warps; and
`PATH_TOOLS_TOOLS` is all of those with the knife and the Shape Builder. `usePathToolsTools()` returns every tool
keyed by id, so an app that wants everything passes `features={[presets.draw, pathTools.pathTools]}` and
`tools={usePathToolsTools()}`. The example takes less:

```tsx
--8<-- "stoat/src/steps/24-paths/Paths.tsx:icons"
```

A tool names its glyph, and a palette can only draw one from a table the provider registers. The pen, the
pencil, and `anchors` name glyphs in core's table, which `kitIcons` holds. The package's other tools name glyphs
in its own table, `@weasel-js/path-tools/icons`, so an app registers it beside the kit's. Chapter 31 covers icons.

## Extending path edit

A **path-edit extension** (`PathEditExtension`) adds to path edit without path edit knowing of it. A preset
carries its extensions in its `pathEdit` field. One can draw marks under the anchors (`marks`), add points to
press (`parts`), take a share of an anchor drag (`drag`), and finish or refuse every edit (`finishEdit`). The
curvature comb, the direction arrows, and the corner widgets of `fillet` are extensions. Chapter 48 has the rest of
the engine's seams, and [The extension seam](reference/06-editing/08-paths.md#the-extension-seam) the contract.

## The example

The example is a side example: a step of its own, off the line of Stoat, that the next chapter does not build on.
`document.ts` holds the starting scene, `Paths.tsx` the canvas, its presets, and Chapter 16's palette, and
`PathReadout.tsx` the readout. There is no painter, no tool, and no action of the example's own: the kit paints
the paths, and the pen, the pencil, and path edit come from path-tools.

## Testing the step

```tsx
--8<-- "stoat/src/steps/24-paths/Paths.browser.test.tsx"
```

The first test pins path edit: a double-click opens the connector, a drag on its curve bends it until the curve
passes through the point the pointer let go at while both ends stay, and an Alt-click adds an anchor and selects
it. The second pins the pen: three clicks and Enter make one selected path with an anchor at each click. Both
assert on the path data the readout shows; the one pixel read waits for the anchors to be drawn. They run in a real
browser because the canvas needs WebGL and the dispatcher measures real pointer events: a double click is two
clicks within 8 pixels of each other, which the pen's clicks stay outside of.
