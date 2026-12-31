# 56. lbx-editor: an editor for someone else's file format

The two labs kept their work in formats they chose. lbx-editor edits a format it did not: Brother P-touch label files
(`.lbx`), which P-touch Editor writes. It opens one in the browser, lets a person move and change its text,
rectangles, lines, images, and barcodes on a drawing of the tape, saves it back as `.lbx`, and prints it on a P-touch
printer over WebUSB or Web Serial. The `bil-lbx` library reads and writes the format, and `obwat` drives the printer.

Working to someone else's file and someone else's hardware decides most of the app. This chapter reads four of those
decisions: how another program's objects become nodes and poses, which units the app works in, how printing reuses the
screen's drawing, and what pinning weasel costs and buys. It reads lbx-editor at 6db956a (2026-12-18), a repository of
its own that installs weasel 2.1.0 from npm. Modules and functions are named in prose, not quoted, and each claim is
from the source unless it cites the app's CLAUDE.md, its notes for whoever works on it.

Its parts, and the chapters that taught what each is built on:

| Part | Where | Built on | Chapter |
|---|---|---|---|
| The document | `label.ts`, `App.tsx` | `useScene` with one layer, `objects`, of marks whose data is one of five kinds; `useSelection` | [5](05-the-scene-tree.md), [8](08-selection-and-groups.md) |
| The canvas | `App.tsx` | One `<SceneCanvas>` with the `view`, `pick`, `move`, `resize`, `edit`, and `arrange` presets | [17](17-presets-and-contributions.md) |
| Drawing | `drawLabelNode.ts`, `useCanvasLayers.ts`, `paperLayer.ts`, `fonts.ts` | `layers.scene.drawOne` for every node, `textCommand` with MSDF fonts, a render layer for the tape, and `postProcess` | [4](04-painting.md), [26](26-text.md) |
| Tools | `useLabelTools.ts`, `insertFactories.ts` | The packages' tool factories, a barcode tool from `defineTool`, and `insertNodeFactories` | [16](16-tools.md) |
| Dots and drags | `dotSnap.ts`, `useLiveLength.ts` | A resize behavior on `selectTool.resize`, and the drag's proposed poses through `helpersRef` | [14](14-drags-and-previews.md) |
| Files and autosave | `lbxImport.ts`, `lbxExport.ts`, `useLabelFiles.ts`, `useAutosave.ts` | `scene.batch` around bil-lbx's parser and builder; `scene.toJSON()` and `scene.loadState` | [6](06-ops.md), [7](07-history-and-undo.md), [11](11-saving-and-loading.md) |
| Printing | `labelRender.ts`, `printRender.ts`, `usePrintJob.ts`, `usePrintPreview.ts` | `renderSceneToPixels`, then obwat | [40](40-export-and-rendering-off-screen.md) |
| Chrome | `Toolbar.tsx`, `Inspector.tsx`, `EditorStatusBar.tsx`, `PropertyPanel.tsx`, `prefs.ts` | labkit's `LabShell`; ui's `Bar`, `ToolPalette`, `Sidebar`, `PropertyField`, `LayerList`, `PrefsDialog`, and toasts | [21](21-one-schema-every-surface.md), [30](30-the-ui-kit.md) |

[Outside it](reference/16-apps/02-outside-it.md#lbx-editor) says more of the app's manifest and the files that set it
up.

What it leaves out says as much. Its frame is labkit's `<LabShell>`, a titled page frame that needs no lab
([Labs](reference/13-app-frames/02-labs.md#without-the-runtime-and-driving-your-own-renderer)), not `EditorShell`
([Chapter 32](32-the-editor-frame.md)). Its settings are a `localStorage` key each, which `PrefsDialog` draws from a
schema with `values` and `onChange`, not a prefs store ([Chapter 20](20-schemas-and-stores.md)). It leaves out the
`rotate` preset, since labels do not rotate, and `ingest`, whose drop handling would compete with its own.

## Mapping a format onto nodes and poses

**One node per file object.** An `.lbx` file holds a flat list of objects, back to front, and what a person edits
has to go back into that list. So the app gives each object a node: a mark on the `objects` layer whose pose is an
axis-aligned box `{ x, y, width, height }` and whose data is `LabelNodeData`, a union of five kinds, one for each
object type bil-lbx parses. `lbxObjectToNode` in `lbxImport.ts` builds the node, and `sceneToLbxConfig` in
`lbxExport.ts` writes it back.

| `.lbx` object | Node `kind` | The pose is | Kept in `data` |
|---|---|---|---|
| `text` | `text` | The text box: text wraps at its width and aligns in its height | The string, font name, size, weight, italic, both alignments, and color |
| `rect` | `rect` | The rectangle | Square or rounded, roundness, and the pen's color and width |
| `line` | `line` | The box the line crosses corner to corner | The pen's color and width, and `descending`, which diagonal it is |
| `image` | `image` | The picture's box | The bytes as base64, the original file name, and the MIME type |
| `barcode` | `barcode` | The symbol alone, its quiet zone outside it | Nearly every field of bil-lbx's barcode object, name for name, so import and export lose nothing between them |

**The pose means one thing inside the app, and the file boundary converts.** Two kinds of object are shaped
differently in the file. A line there is two points; the node keeps a box and a direction, and `lineEndpoints(pose,
descending)` gives the points back on export, so a line moves and resizes like any other box. A 2D barcode's box in a
P-touch file is the symbol plus two modules of margin on each side; `symbolPoseFromBox` takes them off on import,
using the module size the file states, and `boxFromSymbolPose` puts them back on export. Export also restates the
pose as a module size under the attribute each symbology reads (`barWidth`, `cellSize`, or PDF417's `width`), since,
by the exporter's comments, P-touch redraws a barcode from that and not from its box. Text keeps the font name the file
gives: `substituteFontFamily` picks a registered family only when drawing, so a missing font saves under its name.

**Stacking order is the tree's order.** The file lists objects back to front, and so does the scene's `roots`
([Chapter 5](05-the-scene-tree.md)). Export reads `scene.roots`, not `scene.nodes`, which keeps insertion order
through a restack. The app's CLAUDE.md says bil-lbx is held at 0.3.1 or later because earlier versions parsed the
objects grouped by type, so a label opened restacked and saved that way.

**Every kind drawn through `drawOne`.** What a label looks like on screen has to be what comes out of the printer, so
the app wants one function that draws for both. `drawLabelNode(node, pose, options)` is that function: it returns the
draw commands for all five kinds, and `useCanvasLayers` hands it to the canvas as `layers.scene.drawOne`.
[Chapter 4](04-painting.md) offered `drawOne` for decoration across every node, not for teaching the engine a kind of
node, and the app gives something up by using it this way. With no painter's `silhouette` to test
([Chapter 18](18-picking-affordances-and-cursors.md)), a click picks by the pose's rectangle, so the empty middle of an
unfilled rectangle still selects it.

**New nodes come in the file's shape.** The tools are the packages' own, built from public factories: `useRectTool`,
`useLineTool`, and `useImageTool` from editing, `useTextTool` from text-tools, and `useHandTool` from core. The app adds
a barcode tool with `defineTool`: one drag binding to the `insert` action, with `params: { kind: 'barcode' }`. As
[Chapter 16](16-tools.md) taught, a tool only binds; `insertNodeFactories` decides what `insert` mints, and
`labelInsertFactories` returns `LabelNodeData` for each kind in place of the kit's `{ path, fill }` node.

**Opening a file is one step.** `useLabelFiles` replaces the document inside one `scene.batch('Open <file name>')`
that removes every node and adds the file's, so one undo brings the previous objects back
([Chapter 7](07-history-and-undo.md)). The tape size, the length, the Auto setting, and the cut marks are React
state in `useLabelConfig`, not document values ([Chapter 11](11-saving-and-loading.md)), and that has a cost:
undoing an Open brings back the old objects on the new file's tape. Autosave writes them beside `scene.toJSON()` in
one `localStorage` record, and `migratePersistedScene` fills fields added since a snapshot was saved before
`scene.loadState` reads it, where Chapter 11 used node upgrades in the registry.

**What survives a round trip.** A node per object also sets the limit. What the node data does not mirror is lost when
a file is opened and saved:

| What | Opened, then saved |
|---|---|
| Positions, sizes, order, text and its font, colors, pens, and barcode fields | Kept |
| Text's line and character spacing, vertical text, shrink to fit, and automatic line feeds; a rectangle's fill; a line's arrowheads; an image's effect and threshold settings; each object's name and lock | Dropped: the importer does not read them, so the saved file lacks them |
| A barcode's `brush` | Read as its Opaque background setting only when the file's `generator` is `bil-lbx`. P-touch writes `NULL` on every barcode it makes and draws them opaque anyway, so its barcodes open opaque |
| Images | The node keeps the file's BMP bytes; a PNG or JPEG placed in the app becomes a 32-bit BMP only on export, since `.lbx` embeds only BMP |
| A 3.5mm tape | Opens as 6mm: `detectTapeSize` picks the nearest of the app's six tapes, which leave out 3.5mm |
| Evenly spaced cuts (`regularCut`) | Opens as explicit positions, and saves as `freeCut` |
| The app's own `noDither` and `snapStroke` | Never in the file: kept only in the autosave |

## Physical units

**A world unit is a point.** An `.lbx` file places objects in points, 72 to the inch, and the app takes that as the
world's unit, so nothing converts at the file boundary. The tape is the page ([Chapter 3](03-where-things-are.md)),
drawn landscape: its width on the canvas is the label's length, and its height the tape's width. As with Stoat's page,
it is not a node: `paperLayer` is a render layer placed `before: 'scene'`, in the loaded cassette's color when the
printer reports one.

| Unit | Used for | For a 12mm tape |
|---|---|---|
| Points | Poses, the label's length, the tape's width, and every number in the property panel | 33.6pt wide |
| Millimeters | Tape names, obwat's media lookup (`TAPE_SIZES` carries each `widthMm`), and the status bar's pointer readout | `12mm` |
| Printer dots | The PT-P710BT's 180 dpi grid, where one dot is 0.4pt | 70 dots print: a 28pt band, 2.8pt in from each edge |

**The arithmetic is the app's.** The property panel shows points through ui's `PropertyField` with `unit="pt"` and
one decimal place, finer than a dot. The status bar multiplies by 25.4 / 72 itself, and `useCanvasCursor` maps the
pointer to world points from the view by hand. A field on [Chapter 20](20-schemas-and-stores.md)'s unit display
would also read typed millimeters; these read points only.

**The printable band.** The printhead reaches only the middle of the tape, `printableDots × 72 / dpi` points centered
across it (`printableBandPt`). The scene slot's `postProcess` draws the scene twice, at 35% opacity and then clipped to
the band, so what will not print shows faded ([Render layers](reference/04-drawing/05-render-layers-and-slots.md)).

**Whole dots.** A barcode module 2.4 dots wide prints as a mix of 2- and 3-dot bars, so the app keeps barcodes on the
dot grid in two halves:

| Half | Function | Runs |
|---|---|---|
| Size, stored in the pose | `snapNodePose`: each module a whole number of dots | On insert, on open, on a typed size, on a match-size, on a data edit that changes the module count, and on every frame of a resize, through a behavior in `selectTool.resize.behaviors` whose `onMove` returns the snapped pose ([Chapter 14](14-drags-and-previews.md)) |
| Position, applied when drawn | `gridAligned`: the drawn symbol moved to the nearest dot | Inside `drawLabelNode` when it is given a `grid`, so a move, a nudge, or an align needs no hook |

A size snapped only when drawn would let the property panel show a width that never prints. A position snapped in the
pose would need a hook in every action that moves a node. Core has the same split as engine surface, a `QuantizeRule`
with `stored` and `drawn` hooks over an output grid held in the document
([Quantizing](reference/03-the-scene/12-changing-a-scene.md#quantizing)), which the app does not use.

**A length that follows the drag.** With Auto on, the label ends 5.6pt (2mm) past the rightmost object. A drag commits
nothing until release ([Chapter 14](14-drags-and-previews.md)), so `useLiveLength` fits the length over the canvas's
`helpersRef`: `getEffectiveBounds` gives the proposed pose for a node under the drag and the committed one elsewhere,
and `getGestureBounds` a rectangle being drawn. That length reaches only what is drawn; export, print, autosave, and
the cut marks read the committed one, so an abandoned drag changes none of them.

## Printing

**Print is the screen's drawing at the printer's resolution.** The job and the preview both start in `renderForPrint`:

```mermaid
flowchart LR
  scene["The scene"] --> render["renderForPrint:<br/>renderSceneToPixels<br/>with printDrawOne"]
  render --> rgba["RGBA, one pixel per dot,<br/>printableDots tall"]
  rgba --> raster["obwat rgbaToRaster:<br/>dither, with protected rects"]
  raster --> slice["sliceRasterAtCuts:<br/>one page per label"]
  slice --> paper["printer.print<br/>over WebUSB or Web Serial"]
  rgba --> mask["obwat ditherToMask"]
  mask --> preview["Preview image<br/>in the paper layer"]
```

`labelRenderPlan` turns the label into `renderSceneToPixels` arguments
([Chapter 40](40-export-and-rendering-off-screen.md)): `sourceRect` is the printable band from x = 0 to the label's
length, `scale` is `dpi / 72` on both axes, and the background is white, so the image has one pixel per dot. Its
`drawOne` is `printDrawOne(grid)`, the same `drawLabelNode` the screen calls, with other arguments:

| | Screen (`drawScreenNode`) | Print (`printDrawOne`) |
|---|---|---|
| Colors the document carries | Remapped to the cassette's ink by `remapNodeInk` | As stored, since a remap to white ink would fall under the luminance threshold and print nothing |
| A barcode's bars and background | The cassette's ink and tape colors | Black on white |
| What falls outside the band | Faded by `postProcess` | Cropped by `sourceRect` |

**The preview runs the print.** With Print preview on, `usePrintPreview` runs `renderForPrint` 120 ms after each
committed change, into one WebGL 2 context it keeps on an `OffscreenCanvas`, dithers the result with obwat's
`ditherToMask`, and hands the dots to the paper layer as an image. While it shows, the scene slot's `drawOne` returns
nothing, so the dots are the label.

**Dithering, and what it must not touch.** Dithering is for tone, and a barcode's edges are its content: error carried
from one bar into the next can make it unreadable. The dither is obwat's. `protectedRegions` hands it rectangles in dot space
to quantize at a plain threshold, with no error carried across their edges: every barcode with its quiet zone, and any
object whose Don't dither flag (`noDither`) is on, the default for everything but images.

**The job.** A bad label costs tape, so with its pre-print checks on, `usePrintJob` refuses a barcode that will not
encode or whose modules fall under a dot, and a tape that differs from the one the printer reports. Then it renders,
rasterizes, slices at the cut marks so the cutter fires between labels, and prints, reporting through ui's toasts
([Chapter 30](30-the-ui-kit.md)). The printer's model is fixed, a PT-P710BT.

**What weasel ships for this, which the app does not install.** weasel includes `@weasel-js/p-touch` and
`@weasel-js/dither` ([Print and one-bit output](reference/09-data-in-and-out/06-print-and-one-bit-output.md)), which
cover most of the same ground:

| Job | lbx-editor | weasel |
|---|---|---|
| The band and the render arguments | `printableBandPt` and its own `labelRenderPlan` | `printableBand(tape, media)` and p-touch's `labelRenderPlan` |
| Rendering | `renderLabelToRgba` | `renderLabel`, which awaits `warmRender` first |
| Dither and protect | obwat's `rgbaToRaster` and `ditherToMask`, with `protectedRegions` | `ditherPixels`, with `protectRects` placed by `labelGrid` |
| Cuts and printing | `sliceRasterAtCuts`, then obwat's `printer.print` | `sliceAtCuts` and `printLabel` |
| Writing `.lbx` | `sceneToLbxConfig` from node data, then bil-lbx's `buildLbx` | `sceneToLbx`, from what the scene draws |
| Reading `.lbx` | `importLbx` | None |

The last two rows differ in kind. p-touch writes a file from draw commands, one way, for any scene; lbx-editor's
nodes are the file's objects, so its file is written from node data and opens again as the same nodes. An editor of
`.lbx` files needs a reader, and weasel has none.

## Consuming weasel from npm at a pinned version

**Every weasel package at one exact version.** The manifest names every `@weasel-js` package at `"2.1.0"`, with no
range, where bil-lbx and obwat take caret ranges. weasel's own peers are exact: labkit names core, text-tools, and
theme at its own version, ui names animator, and core names font. So the app lists animator and font though its source
imports neither, and a caret range could let one package resolve ahead of others it must match.
[Peers](reference/01-orientation/02-packages.md#peers) says why weasel uses peers: two copies of core draw blank.

**What moving the pin took.** The app went from 1.11.0 to 2.0.0 in two commits on 2026-11-23. The first changed only
the manifest and the lockfile, Vite from 6 to 8 among them, because labkit 2.0 takes Vite `^8` as a peer. The second,
fcec91b, ported the source. Its message lists what 2.0 moved:

| Change | In the port |
|---|---|
| Hooks moved to plugin packages | `useSelection` and the rect, line, and image tools from editing, `useTextTool` from text-tools, `useSceneLayerList` and `kitIcons` from ui-canvas; three packages join the manifest |
| Presets | `features` takes editing's preset objects, not names; `pick` now mounts a lasso, which the palette turns off |
| Renamed props and values | `isOpen` to `open`, `ariaLabel` to `aria-label`, `toast.error` to `toast.danger`, selection mode `'multi'` to `'multiple'` |
| Replaced components | labkit's `Toolbar` and the kit's `StatusBar` to ui's `Bar`; `ToggleBar` and `ButtonBar` to `SegmentedBar` |
| Data shapes | Node kind `'leaf'` to `'mark'`; an image command's `w` and `h` to `width` and `height`; `fitViewToBounds` may return null |

A major version asked for a day's port, and nothing asked for it until the app chose the day. That is what the pin
buys: the app changes only in a commit that moves it, as it did again on 2026-12-18, to 2.1.0.
[Versions and releases](reference/01-orientation/05-versions-and-releases.md) has what each kind of release may change.
