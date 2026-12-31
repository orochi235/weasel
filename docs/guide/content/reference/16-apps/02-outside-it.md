---
packages: [labkit, ui]
---

# 16.2 Outside it

Five projects outside this repository are built on weasel, each in a repository of its own that installs the
`@weasel-js/*` packages from npm. They cover the shapes an app takes beyond the editor frame: a lab tuning an
algorithm over several pages (segmento), a lab whose output is the product (agnew), an editor for another program's
file format in physical units (lbx-editor), a player that ships none of weasel at runtime (tracey), and a live
dashboard with a scene but no document (skulkr's dashboard). For each, this page says which packages its manifest
names, what it takes from the engine and what it leaves out, which version it pins, and which pages of this reference
cover what it uses. The source is read from each project's own checkout, at the commits under
[Read from](#read-from); nothing here was run.

Most of what they take comes through two packages: labs from `@weasel-js/labkit`, and components from
`@weasel-js/ui`. The import paths these projects use:

| Import | Used for | React |
|---|---|---|
| `@weasel-js/labkit` | `Lab`, `LabShell`, `defineInstrument`, the config builder `f`, `ControlPanel`, `useTrialState`, `useTrialHistory`, `usePersistedState`, `TrialTransport` | Required peers `react` and `react-dom` (`^19.0.0`); labkit also imports `@weasel-js/core`'s root, which needs React too. |
| `@weasel-js/labkit/loupe` | `useLensRegion`, `createPixelSource`, and `useFrameSchedule`, which declare a canvas of the app's own to the lab's loupe | As the root. |
| `@weasel-js/labkit/link` | `useHashLink`, `hashLink`, and `jsonCodec`: trial state kept in the URL hash | As the root. |
| `@weasel-js/labkit/styles.css` | The lab shell's stylesheet, imported once in the entry | None. |
| `@weasel-js/ui` | The component barrel: `Icon`, `Select`, `EffectList`, `ResizeHandle`, `MenuButton`, `ToastRegion` | Peers `react` and `react-dom` (`>=18`). |
| `@weasel-js/ui/components/*` | One component per subpath (`Segmented`, `Properties`, `Tooltip`, `LiveQuantity`, …), so a bundle loads only those | As the root. |
| `@weasel-js/ui/style.css` | The components' stylesheet, which the published package ships as a file | None. |

labkit's peers `@weasel-js/core`, `@weasel-js/text-tools`, and `@weasel-js/theme` name an exact version (`2.1.0` in
this repository), and so does ui's peer `@weasel-js/animator`; `vite` is labkit's one optional peer, for
`@weasel-js/labkit/vite`. Why weasel packages are peers is [§1.2](../01-orientation/02-packages.md#peers).

Neighbors: the apps in this repository are [§16.1](01-in-this-repository.md), and the shapes an app can take
[§16.3](03-shapes-of-app.md). Labs in full are [§13.2](../13-app-frames/02-labs.md), the UI kit is
Part 11 from [§11.1](../11-app-chrome/01-the-ui-kit.md), and numbers with units are
[§2.5](../02-foundations/05-numbers-with-units.md).

## The five at a glance

| Project | Shape | Frame | weasel at runtime | Pin |
|---|---|---|---|---|
| segmento | A lab tuning an algorithm, over two pages | `<Lab pages>` | labkit, ui, font, paint, geom; no scene | `2.1.0` exact (the lab), `^2.1.0` (the library) |
| agnew | A lab whose output is the product, deployed as the site | `<Lab>`, one instrument, one trial | labkit, ui, and icons only; three.js draws | `^2.1.0` |
| lbx-editor | An editor for P-touch `.lbx` label files, in points | `<LabShell>` around a `SceneCanvas` | core, editing, ui, ui-canvas, text-tools, labkit | `2.1.0` exact |
| tracey | A player for baked outline animations, and a lab to tune them | `<Lab>` (the lab only) | None: weasel is a build-time and lab dependency | `2.1.0` exact in `devDependencies`, `^2.1.0` as optional peers |
| skulkr's dashboard | Live data in the UI kit, with a scene built from it and no document | Its own shell under `WeaselProvider` | core, editing's `pick`, hud, ui, prefs, quantity, and more | `2.1.0` exact |

All five are on `2.1.0`, the version this repository's manifests name. Since every weasel package releases at one
version ([§1.5](../01-orientation/05-versions-and-releases.md)) and labkit's and ui's weasel peers are exact, an app
names every `@weasel-js/*` package it installs at one version.

**Running against a checkout.** segmento and skulkr's dashboard declare weasel in an `.alpo.json` (`"via": "vite"`,
packages `@weasel-js/*`) and mount alpo's Vite plugin, which serves a local weasel checkout's built `dist` over the
published packages while a link is active. segmento's `repo` is `~/src/weasel`; skulkr's is
`~/src/weasel/.worktrees/stable`, a worktree its README says is kept at the last commit of weasel's `main` that passed
whole. Both Vite configs set `resolve.dedupe` for `react` and `react-dom`, since a linked checkout would otherwise
load its own React; skulkr adds `react-aria`, `react-aria-components`, and `react-stately`, because a trigger from one
React Aria copy and a popover from another share no state. The link record (`.alpo.local.json`) is gitignored.
lbx-editor, agnew, and tracey install from npm only.

## segmento's lab { .react }

segmento designs a segment display that can show a given set of glyphs from a font. The repository is an npm
workspace of two packages: `segmento` (`packages/segmento`), the algorithm with no DOM, and `@segmento/lab`
(`apps/lab`), a labkit lab for tuning it.

| Manifest | weasel and blits dependencies, as written |
|---|---|
| `packages/segmento/package.json` | `"@weasel-js/geom": "^2.1.0"` |
| `apps/lab/package.json` | `"@msb235/blits": "^1.11.0"`, and `"2.1.0"` for each of `@weasel-js/core`, `font`, `geom`, `icons`, `labkit`, `paint`, `ui`, `ui-canvas`, and `ui-logic` |

The lab's source imports no `@weasel-js/ui-logic`, nor `@weasel-js/geom` directly; geom reaches it through the
library.

**The library** uses geom alone: `pathFromD` to read glyph outlines, `@weasel-js/geom/booleans`
(`pathToMultiPolygon`, `multiPolygonToPath`, and `pathFaceArrangement`, which cuts the cell into faces), and
`@weasel-js/geom/warp`'s pin warp (`pinWarpMap`, `pinWarpSolve`) to bend a glyph. `geom/booleans` needs
`polygon-clipping` and the pin warp needs `earcut`, both optional peers of geom; the library's manifest names both,
and `clipper-lib`.

**The lab** is two pages, each its own HTML entry (`index.html`, `snap.html`) and its own stored trial:

| File | What it sets up |
|---|---|
| `apps/lab/src/pages.ts` | `PAGES`, `{ value, label, href }` for Segmento (`'./'`) and Snap (`'snap'`), and `LAB_PAGES`, the same as `LabPage`s (`{ href, label }`). Both pages pass it as `<Lab pages>`, so each page's title switches to the other. |
| `apps/lab/src/main.tsx` | `<Lab instruments={[segmento]} title="segmento" mode="dark" addTrial={false} zoom={false} menuBar={false} storageKey="segmento" renderers={{ family: familyControl }} pages={LAB_PAGES}>` inside an `IconRegistryProvider` holding `kitIcons` and segmento's own table. |
| `apps/lab/src/snap/main.tsx` | The Snap page: the same props over one instrument, `snap`, with `title="segmento snap"` and `storageKey="segmento-snap"`. |
| `apps/lab/src/config.ts` | The settings, declared with labkit's `f` and typed by `ConfigOf`. |
| `apps/lab/src/useLabHistory.ts` | The lab's own undo history, handed to the trial with `useTrialHistory`. |

The instrument is `defineInstrument<LabState, Config>` with `config`, `initialState`
(`{ edits: [], locked: '', strokes: [], pins: [] }`), `render` (the `Workspace`), two sidebar sections marked
`start: true` (Readout and Preview), and `undo: { snapshotOn: [] }`, so the trial takes no snapshots of its own.
Instead `useLabHistory` keeps one stack over settings, edits, locks, strokes, and pins and hands it over as a
`TrialHistorySource`; its `record` does nothing, because the history already records a settings change by diffing the
render it causes. The `family` setting draws its own control through a `LeafRenderer`. Panel state that survives a
reload (the glyph sort, shading, the glyph column's width, the open edit, Preview's text, saved glyph sets, and what
the Fit pane and the Snap page show) uses `usePersistedState`, and so do the undo stacks (`'history'`).

It passes no `loupe`, so both pages get the lens overlay `<Lab loupe>` defaults to.

| Takes | Leaves out |
|---|---|
| labkit's `Lab`, pages, config builder, persisted state, and trial history | The scene graph: the big cell and the edit views are SVG, and the glyph grid's and Preview's small cells are 2D canvases the lab paints itself |
| ui's `Icon`, `Select`, `EffectList` (the edits list), `ResizeHandle`, and `SegmentedBar` (`ui/components/Segmented`) | The dispatcher, tools, and actions: the views handle their own pointer events |
| font's outline registry: `loadFontOutlines`, `glyphOutline`, `listFontOutlines`, `registerFontOutlines`, `outlineFace`, `canQueryLocalFonts`, `enableLocalFontOutlines` | Text layout: glyphs are read as outlines only |
| paint's `cssColorLiteral`; icons' `toIconRef` and the `IconTable` type | Everything core itself owns |

To build something like it, read [§13.2](../13-app-frames/02-labs.md) (pages, undo, persistence, chrome, the
loupe), [§2.1](../02-foundations/01-geometry.md), [§6.7](../06-editing/07-booleans.md),
[§6.9](../06-editing/09-path-effects-and-warps.md), and [§7.3](../07-text/03-fonts.md).

## agnew's lab { .react }

agnew draws spirograph-style line art in 3D. Its library, `agnew` (`packages/agnew`), is a curve model with no DOM and
an `agnew/three` renderer, and takes `three` as a peer. All it imports from weasel is types: `ParamBoolean`,
`ParamEnum`, and `ParamNumber`, which describe a block's params. The lab, `@agnew/lab` (`apps/lab`), is the product: it
is deployed as the project's site, and `?bare` or `?present`, both read by labkit, opens it presenting, the picture
alone, for embedding.

| Manifest | weasel and blits dependencies, as written |
|---|---|
| `packages/agnew/package.json` | `"@msb235/blits": "2.0.0"`, `"@weasel-js/prefs-schema": "^2.1.0"` |
| `apps/lab/package.json` | `"^2.1.0"` for each of `@weasel-js/core`, `icons`, `labkit`, `theme`, and `ui`; `"@weasel-js/icons-plugin": "^2.1.0"` in `devDependencies` |

The lab's source imports only `@weasel-js/labkit` (and `/link`, `/loupe`, `/styles.css`), `@weasel-js/ui`, and
`@weasel-js/icons/react`. `vite.config.ts` mounts `weaselIcons.vite({ mode: 'app' })`, and `main.tsx` hands the
`virtual:weasel-icons` table to `IconRegistryProvider`, so the build ships only the glyphs used.

| File | What it sets up |
|---|---|
| `apps/lab/src/App.tsx` | `<Lab instruments={[agnewInstrument]} title=… mode="dark" transport={false} addTrial={false} zoom={false} suppress={['clone', 'close', 'reset', 'snapshot']}>`. No `storageKey`, so labkit persists nothing; the state lives in the URL hash. |
| `apps/lab/src/link.ts` | `LINK`, the `LinkSpec` (`version: 1`) that `useHashLink` and `hashLink` read and write the state through, and `initialState`, which opens on the hash. |
| `apps/lab/src/instrument.tsx` | `defineInstrument<AgnewState, Record<string, never>>`: `defaultConfig: () => ({})` and no `config`, so the trial has no settings panel; `undo: { snapshotOn: [EDIT], maxDepth: 100 }`; `clock: { loop: true, rate: 1 }`; `orbit: false`; four sidebar sections (Preset, Look, Curve, Export). |
| `apps/lab/src/session.ts` | Emits `EDIT` (`'agnew.edit'`) through the render context's `emit` only when the trial's last edit is more than `GESTURE_GAP_MS` (500 ms) old, so a slider's drag is one undo step. |
| `apps/lab/src/Picture.tsx` | The three.js view, driven by `useTrialClock`, with `TrialTransport`, `usePresentation`, and `useHashLink`. |

**Settings without a config.** The instrument declares no `config`; each sidebar section builds its own form with
`resolveConfigSchema` over an `f` schema (`f.params` over the library's own params, for a block) and draws it with
`ControlPanel`, writing into trial state rather than trial config. `orbit: false` says the instrument draws 3D with a
camera of its own, which silences the warning a 3D view in a trial with no orbit raises. `suppress` throws on an id
that is not there; the four agnew drops are built-in trial actions. The block stack is ui's `EffectList`.

**The lab's loupe over a WebGL canvas.** `ArtLoupe.tsx` mounts no lens. It declares the canvas to the loupe every
`<Lab>` has, with `useLensRegion` and a `createPixelSource` that reads the canvas's pixels, and renders nothing. While
the trial presents, `Picture` leaves it out.

| Takes | Leaves out |
|---|---|
| `Lab` presenting, the trial clock and transport, undo over custom events, `ControlPanel` as a standalone form | Rendering: three.js draws every style, on the CPU or on the GPU |
| `EffectList` from ui; the icon registry and the icon build plugin; hash links; the lab's loupe | The scene graph, kernel3d, and the dispatcher |
| | labkit persistence and trial management |

To build something like it, read [§13.2](../13-app-frames/02-labs.md) ("Presenting", "Undo", "Config and the
control panel", "Capabilities"), [§11.4](../11-app-chrome/04-icons.md), and [§8.1](../08-motion/01-clocks.md).

## lbx-editor { .react }

A visual editor for Brother P-touch label files (`.lbx`): open, edit, save, and print over WebUSB or Web Serial.
weasel gives it the scene, the canvas, the tools, and the chrome; `bil-lbx` reads and writes the file format, and
`obwat` drives the printer.

| Manifest | weasel dependencies, as written |
|---|---|
| `package.json` | `"2.1.0"` for each of `@weasel-js/animator`, `core`, `editing`, `font`, `icons`, `labkit`, `prefs`, `text-tools`, `theme`, `ui`, and `ui-canvas` |

Its source imports no `@weasel-js/animator` or `@weasel-js/font`; they are listed as the exact peers ui and core
require.

**Units.** World units are points, 72 to the inch. The tape is the page, drawn landscape: its width on the canvas is
the label length in points, its height the tape width in points. Print is `renderSceneToPixels` with `printDrawOne`,
which calls the screen's `drawLabelNode` with the stored colors and black-on-white barcodes, `scale` `dpi / 72` on
both axes, and `sourceRect` the printable band, centered in the tape (`src/labelRender.ts`, `src/printRender.ts`). The
property fields show points, at one decimal but for a stroke's width at two, and the status bar the pointer in
millimeters, which the app converts itself; it uses no `@weasel-js/quantity`.

| File | What it sets up |
|---|---|
| `src/main.tsx` | Imports `@weasel-js/theme/tokens.css`, `@weasel-js/theme/fonts.css`, `@weasel-js/ui/style.css`, and `@weasel-js/labkit/styles.css`, tokens first; mounts `IconRegistryProvider` with `kitIcons` whole and the app's own table. |
| `src/App.tsx` | `useScene` with one system layer (`'objects'`), `useSelection({ mode: 'multiple' })`, and `DepRegistryProvider`, `ActionsProvider`, and `SelectionContextProvider` around `<LabShell title="Label Editor" mode="auto">`, whose `header` and `footer` are the app's own toolbar and status bar. The `SceneCanvas` takes `features={[view, pick, move, resize, edit, arrange]}` from `@weasel-js/editing/presets`, a `tools` patch, `insertNodeFactories`, `onToolsCreated`, `selectTool={{ rotate: false, resize: { behaviors } }}`, `viewport={{ recenter }}`, a controlled `view`, and `layers`. |
| `src/useCanvasLayers.ts` | `layers`: a `paper` layer drawn `before: 'scene'` (the tape), `scene: { drawOne, postProcess }`, which dims content outside the printable band, and the size of the `selectionOverlay` handles. While the print preview shows, `drawOne` draws nothing. |
| `src/labelRender.ts` | The unit math onto `renderSceneToPixels`. |

`pick` mounts the select tool; every other palette tool is in the `tools` patch, the barcode tool from routing's
`defineTool` and the rest from the packages' public factories, and the patch's key order sets the palette's order. It
leaves out `rotate` (labels do not rotate) and `ingest`, whose drop handling would compete with the app's own
`onDrop`. Its `tools` patch also sets `lasso: false`, dropping the lasso `pick` mounts since 2.0. The chrome is ui,
imported by subpath but for `Icon`: `Bar` (the toolbar and the status bar), `ToolPalette`, `PrefsDialog`,
`ToastRegion`, `PropertyList` and `PropertyField` (`ui/components/Properties`), `Sidebar`, `ZoomControl`, `ActionBar`
(its `reorder` group for z-order), `Callout`, and `LayerList` fed by ui-canvas's `useSceneLayerList`.

| Takes | Leaves out |
|---|---|
| A scene, presets, tools from public factories, insert factories, a custom `drawOne`, headless raster | `EditorShell`: the frame is `LabShell` and the app's own panels |
| MSDF text through `textCommand` | `@weasel-js/quantity`; units are the app's arithmetic |
| ui components by subpath, `PrefsDialog` | The icon build plugin; it registers all of `kitIcons` |
| | `rotate` and `ingest` presets |

To build something like it, read [§5.14](../05-input/14-presets.md), [§5.12](../05-input/12-tools.md),
[§4.6](../04-drawing/06-painters.md), [§4.10](../04-drawing/10-rendering-off-screen.md),
[§2.5](../02-foundations/05-numbers-with-units.md) (for units weasel can carry instead),
[§11.1](../11-app-chrome/01-the-ui-kit.md), and [§13.1](../13-app-frames/01-the-editor-frame.md) for the frame it
does without.

## tracey

tracey bakes any SVG's paths, schedules pens along them by distance, and plays the result: with a runtime that
depends on nothing, as a blits patch, or compiled to a file: an SVG that animates by CSS or by SMIL alone, or a Lottie
animation. weasel measures the paths and writes the files at build time, and nothing that plays them needs it.

| Manifest | weasel and blits entries, as written |
|---|---|
| `package.json` `devDependencies` | `"2.1.0"` for each of `@weasel-js/animator`, `core`, `geom`, `icons`, `labkit`, `lottie`, `svg`, `theme`, `ui`, and `ui-canvas`; `"@msb235/blits": "^1.11.0"` |
| `package.json` `peerDependencies`, each optional | `"^2.1.0"` for each of `@weasel-js/animator`, `geom`, `lottie`, and `svg`; `"@msb235/blits": "^1.4.0"` |

| Import | Source | Needs |
|---|---|---|
| `tracey` | `src/runtime/` | Nothing |
| `tracey/compile` | `src/compile/` | `@weasel-js/animator`, `@weasel-js/geom`, `@weasel-js/lottie`, and `@weasel-js/svg` |
| `tracey/blits` | `src/blits/` | `@msb235/blits` |
| `tracey/bake` | `src/bake/` | `@weasel-js/geom`, `@weasel-js/svg`, and a `DOMParser` |

**The bake** (`src/bake/bake.ts`) reads the SVG with `parseSvg` from `@weasel-js/svg`, and measures each path with
geom: `pathFromD`, `pathLengthTable`, `lengthAtCurve`, `pointAtLength`, `boundsOfPath`, `rotatePathAbout`, and
`pathToD`. It writes each edge's end points, control points, and exact arc length, and for a curve points at equal
steps of arc length; the runtime reads that JSON (`src/runtime/outline.ts`). The CLI, `scripts/tracey.ts`, runs the
bake under jsdom for all four of its commands, `tracey bake`, `css`, `smil`, and `lottie`. `@weasel-js/svg` 2.1.0
takes core, export, text-tools, and animator as peers, so the bake's install carries them, at build time only.

**The compile** (`src/compile/clip.ts`) turns a trace into an animator `Clip` that keys each pen's trim, over SVG nodes
it builds, and `compile(format, …)` writes them with `serializeCssAnimatedSvg` or `serializeSmilAnimatedSvg` from
`@weasel-js/svg/animate`, or `writeLottie` from `@weasel-js/lottie`. A stroke aligned inside or outside its shape is
cut with `pathUnion` and `pathSubtract` from `@weasel-js/geom/booleans`; Lottie centers it and warns.

**What keeps the runtime clear.** `test/runtime-deps.test.ts` fails when a file in `src/runtime/` imports anything but
its own modules, and when a package that `tracey/bake`, `tracey/blits`, or `tracey/compile` imports is not an optional
peer.

**The lab** (`src/lab/`) is `<Lab instruments={[outline]} title="tracey" mode="dark" storageKey="tracey">` with
`kitIcons`. Its one instrument, `Outline`, uses labkit's own canvas rather than a scene: `canvas.layers` are an
`outline` layer marked `timed` (redrawn every frame the clock moves) and a `route` layer, and `canvas.initialView`
frames the specimen from the viewport's size. `clock` is a function of the config (`duration`, looping). `render`
returns the route's drag handles, positioned with `as2DView(trial.view)`. Chrome: a Route sidebar section, and
`TrialTransport` and an Export menu (CSS SVG, SMIL SVG, or Lottie JSON) in the status region. `undo: {}` keeps the
default snapshots.

| Takes | Leaves out |
|---|---|
| geom's arc-length tables, svg's parser, and the CSS, SMIL, and Lottie writers, at build time | All of weasel at runtime |
| labkit's canvas layers, trial clock, and transport, for tuning | The scene graph and `SceneCanvas`, even in the lab |

To build something like it, read [§9.3](../09-data-in-and-out/03-svg.md), [§9.7](../09-data-in-and-out/07-lottie.md),
[§8.4](../08-motion/04-timelines-and-clips.md), [§2.1](../02-foundations/01-geometry.md),
[§13.2](../13-app-frames/02-labs.md) ("Capabilities"), [§8.1](../08-motion/01-clocks.md), and the composer and player
split in [§1.2](../01-orientation/02-packages.md#composer-and-player).

## skulkr's dashboard { .react }

A live page of the projects skulkr works on: a treemap of a project's areas, the queues, the runs under way, charts,
and each area's defects. The URL hash names the page: an overview of every project, or one project's Scour, Dredge, or
Questions page. It is its own package in `dashboard/` (`skulkr-dashboard`, not a workspace). Its data comes from the
skulkr CLI, which a Vite plugin (`server/plugin.ts`) runs, and one WebSocket per page (`server/liveSocket.ts`)
announces each change. The scene on its map is a view of that data and is never saved; what a person changes, such as
a queue's order, is a request to the server.

| Manifest | weasel and blits dependencies, as written |
|---|---|
| `dashboard/package.json` | `"@msb235/blits": "^1.11.0"`, and `"2.1.0"` for each of `@weasel-js/animator`, `clock`, `core`, `editing`, `font`, `geom`, `gestures`, `hud`, `icons`, `loupe`, `paint`, `prefs`, `quantity`, `react`, `registry`, `routing`, `scale`, `select`, `storage`, `svg`, `theme`, and `ui` |

Its source imports no `@weasel-js/font`, `loupe`, or `paint` directly.

| File | What it sets up |
|---|---|
| `src/main.tsx` | Imports `@weasel-js/theme/tokens.css`, `@weasel-js/theme/fonts.css`, `@weasel-js/core/style.css`, and `@weasel-js/ui/style.css`; renders `IconRegistryProvider`, its own color-mode provider, `ThemeProvider` with `defineTheme({ name: 'skulkr-dashboard' })`, and `WeaselProvider` around the pages, once the fonts have loaded. Calls the renderer's `warmPrograms` first, through an optional cast. |
| `src/map/mapScene.ts` | `createMapScene`: `createScene` with two system layers (`'map'`, `'breath'`) and `RectPose`, and one node painter (`nodeShapesOf(scene).register(MAP_PAINTER)`, from `mapPainter.ts`). `mapNodeSpecs` lists the nodes the data calls for, and `syncMapScene` makes the scene hold exactly the current specs inside `scene.untracked`, so no refresh enters history, keeping node ids so the selection survives. |
| `src/map/Treemap.tsx` | A `SceneCanvas` with `features={[pick]}`, or `[outline, view]` while the viewer's `map.zoom` preference is on; `selection`, `layers` (`scene: { cache: true }`, and a selection outline with `follow: 'shape'` and `mask: { hidden: 0.35 }`), `backgroundFill`, `animator`, `onHover`, `layerVisibility` hiding the breath layer, and `ambient` with hud's contribution. While an area is live and the loupe is closed, a second `SceneCanvas`, no features, shows only the breath layer, faded by a CSS animation. The loupe is hud's `useLoupe`. |
| `src/prefs/dashPrefs.ts` | `DASH_PREFS`, a `pref.group` schema, over `usePrefsStore`; `repoStorage.ts` is its storage adapter, which keeps some leaves apart for each repository. `PrefsDialog` draws it. |

The rest of the page is the UI kit by subpath: `Tooltip` (anchored with `anchorRect`), `LiveQuantity` and
`QuantityText` over `@weasel-js/quantity`, `DataGrid`, `Tree`, `Segmented`, `Slider`, `Popover`, `ItemList`,
`ResizeHandle` between the panes, `Prefs`, and more. Charts are SVG of the app's own; `@weasel-js/scale` gives only the
`warpScale` that places a value on the map's color ramp. The queues' selection is `@weasel-js/select` (`select`,
`intentOf`), and the map's is editing's `useSelection`.

**Was ahead of its pin.** Its README still names 2.0.0 and describes features as unreleased that 2.1.0 now carries (the
round HUD lens, `Tooltip`'s `anchorRect`, `LiveQuantity`, `outline.mask`, `QuantityText`'s `hang`, and `rarityTones`
and `toneAt`), as a comment in `main.tsx` does of `warmPrograms`.

| Takes | Leaves out |
|---|---|
| A scene as a live view: `createScene`, untracked sync, a registered painter, layer caching | A document: no saving, no history, no editing presets but `pick` and `outline` |
| The UI kit for every panel, quantities that tick, a prefs store | A frame: neither `EditorShell` nor labkit |
| hud's loupe, the animator | Chart nodes: its charts are SVG |

To build something like it, read [§3.1](../03-the-scene/01-a-scene.md), [§3.12](../03-the-scene/12-changing-a-scene.md)
(untracked writes), [§4.6](../04-drawing/06-painters.md), [§4.5](../04-drawing/05-render-layers-and-slots.md),
[§11.1](../11-app-chrome/01-the-ui-kit.md), [§11.8](../11-app-chrome/08-the-loupe.md),
[§2.5](../02-foundations/05-numbers-with-units.md), and [§12.2](../12-settings/02-stores.md).

## Read from

Each project's checkout, read 2026-12-31: segmento at e6656a5 (2026-12-26), agnew at 56e0dba (2026-12-25), lbx-editor
at 6db956a (2026-12-18), tracey at 4e3e573 (2026-12-25), and skulkr at 0c8fb52 (2026-12-30). segmento: `README.md`
("Layout", "In the lab", "Snap"), `package.json`, `.alpo.json`, `.gitignore`, `packages/segmento/package.json`,
`packages/segmento/src/bend.ts`, the imports of `packages/segmento/src`, `apps/lab/package.json`,
`apps/lab/vite.config.ts`, `apps/lab/src/main.tsx`, `pages.ts`, `useLabHistory.ts`, and `snap/main.tsx`, and the
imports of `apps/lab/src`. agnew: `README.md`, `CLAUDE.md`, `package.json`, `packages/agnew/package.json`,
`apps/lab/package.json`, `apps/lab/vite.config.ts`, `apps/lab/src/main.tsx`, `App.tsx`, `instrument.tsx`,
`ArtLoupe.tsx`, `Picture.tsx`, `link.ts`, `schema.ts`, and `session.ts`, and the imports of `apps/lab/src`.
lbx-editor: `README.md`, `CLAUDE.md` ("Architecture", "Weasel integration", "Current state"), `package.json`,
`src/main.tsx`, `App.tsx`, `icons.ts`, `labelRender.ts`, `printRender.ts`, `useCanvasLayers.ts`, `useLabelTools.ts`,
`LayersPanel.tsx`, and `EditorStatusBar.tsx`, and the imports of `src`. tracey: `README.md`, `package.json`,
`vite.config.ts`, `scripts/tracey.ts`, `src/bake/bake.ts`, `src/compile/clip.ts`, `src/runtime/outline.ts`,
`src/lab/main.tsx`, `export.tsx`, and `outline.tsx`, and `test/runtime-deps.test.ts`. skulkr: `CLAUDE.md`,
`package.json`, `dashboard/README.md`, `dashboard/package.json`, `dashboard/.alpo.json`, `dashboard/vite.config.ts`,
`dashboard/server/liveSocket.ts`, `dashboard/src/main.tsx`, `Pages.tsx`, `hash.ts`, `map/mapScene.ts`,
`map/mapPainter.ts`, `map/Treemap.tsx`, `prefs/dashPrefs.ts`, and `prefs/repoStorage.ts`, and the imports of
`dashboard/src`. In this repository: `packages/labkit/package.json`, `packages/ui/package.json`,
`packages/labkit/src/lab/labProps.ts`, `lab/LabShell.tsx`, `lab/LabSwitcher.tsx`, `instrument/types.ts`,
`trial/trialHistory.ts`, `state/usePersistedState.ts`, `state/view.ts`, `chrome/types.ts`, `chrome/trialActions.tsx`,
`loupe/index.ts`, and `loupe/lens/LabLoupe.tsx`; `packages/editing/src/presets.ts`;
`packages/core/src/barrel/canvas.ts`; `packages/geom/src/warp/index.ts` and `booleans/index.ts` (2026-12-13); and,
again on 2026-12-31, the manifests of labkit, ui, geom, svg, and lottie, with labkit's `lab/labProps.ts`,
`lab/presentation.tsx`, and `loupe/index.ts`.

Not yet covered here, and still to be read from the source: the rest of segmento's Snap page (`apps/lab/src/snap/`)
and its worker, agnew's panels in full, lbx-editor's print job (`src/usePrintJob.ts`), tracey's route editing
(`src/lab/route/`), and skulkr's Scour page (`dashboard/src/saturation/`) and server plugin.
