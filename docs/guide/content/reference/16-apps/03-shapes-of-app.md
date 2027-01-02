---
packages: [core, renderer]
---

# 16.3 Shapes of app

An app built on weasel takes one of five shapes: an editor, a viewer, a lab, a dashboard, or a player. The shape
decides which packages it installs and which entries it imports, and so what its bundle carries. This page says, for
each shape, what it takes from the engine and what it leaves out, with the apps of
[§16.1](01-in-this-repository.md) and [§16.2](02-outside-it.md) as the examples. It then covers the composer and
player split in practice: which entries a player stops at, and what the repository measures about what a bundle
holds.

The engine a player or viewer reaches is `@weasel-js/core` and the renderer under it, `@weasel-js/renderer`:

| Import | Carries | React |
|---|---|---|
| `@weasel-js/core` | The scene, `SceneCanvas`, `SceneViewCanvas`, `DrawCanvas`, `renderSceneToPixels`, and the snapshot codec and document envelope | A required peer (`>=18`) |
| `@weasel-js/core/presets` | Core's two presets, `view` and `viewTools` | Through core's root |
| `@weasel-js/core/json` | `stableStringify` and the snapshot codec (`decodeSnapshot`, `parseSnapshot`, `encodeSnapshot`, `stringifySnapshot`, `snapshotReplacer`) | None, and no DOM |
| `@weasel-js/core/math` | `PoseDescriptor`, `AUTO_POSE_DESCRIPTOR`, `translatePoseViaDescriptor`, `rotatePoint`, `clipNothing`, and the pixel-render size checks | None, and no DOM |
| `@weasel-js/core/render-worker` | `hostSceneRender` and `serveSceneRender`, what a render worker's module imports, with `registerNodeShape`, `refreshNodeShapes`, the painter types, and `defaultDrawOne` with `defaultPaintBounds` to paint as the page does (a wrapping `drawOne` passes `paintBounds: defaultPaintBounds` to keep culling) | Not on the React-free list; kept off the main entry so a worker reaches no component and no stylesheet |
| `@weasel-js/renderer` | `WeaselRenderer`: draw commands to pixels | None; needs a browser and WebGL2 |

core's other peers are `@weasel-js/font` (exact version) and `@msb235/blits`; the renderer's one peer is
`@weasel-js/font`. Both declare `weasel.needs: ["webgl2"]`.

Neighbors: the apps themselves are [§16.1](01-in-this-repository.md) and [§16.2](02-outside-it.md); tiers, entry
kinds, and the composer and player rule are [§1.2](../01-orientation/02-packages.md#composer-and-player); how a
feature splits into a runtime half and an authoring half is
[§15.2](../15-extending/02-shipping-a-feature.md#runtime-and-authoring-halves); the frames an editor or a lab is built
in are Part 13, from [§13.1](../13-app-frames/01-the-editor-frame.md). The guide teaches the split in
[Chapter 51](../../51-composer-and-player.md).

## The five shapes

| Shape | Takes | Leaves out | Examples |
|---|---|---|---|
| Editor | A scene with history, a `SceneCanvas` with editing's presets and tools, a frame (`EditorShell`, or labkit's `LabShell`), the UI kit, preferences, and storage | Little: an editor is the composer, and takes most of weasel | WeaselDraw (`apps/draw`), WeaselChart (`apps/chart`), lbx-editor |
| Viewer | A scene loaded from a snapshot, drawn by a `SceneCanvas` with no presets or `view` alone, or by a `SceneViewCanvas` | Editing presets, tools, the frame, preferences, devtools | skulkr's breath canvas: a second `SceneCanvas` with no features; Stoat's figure renderer, which draws a diagram scene to SVG with no canvas and no React |
| Lab | labkit's `Lab` and instruments, the UI kit, and a canvas of labkit's own or none | Usually the scene graph and the dispatcher | The theme editor, the UI lab, segmento's lab, agnew's lab, tracey's lab |
| Dashboard | A scene as a live view of outside data, written untracked; a `SceneCanvas` with `pick` alone; the UI kit for every panel | A document: no saving, no history, no frame | skulkr's dashboard |
| Player | What plays, renders, or loads a document, and nothing that edits one | Every authoring package; at the limit all of weasel, which runs at build time only | tracey |

No app in this repository or outside it is a viewer alone; the examples are viewer parts inside other shapes.

### Editor

An editor installs the composer's side: core, `@weasel-js/editing` and its `/presets`, the tool packages
(`path-tools`, `text-tools`), the editor frame, `ui`, `prefs`, and `storage`. [§16.1](01-in-this-repository.md) lists the
packages WeaselDraw's and WeaselChart's source imports. An editor
outside the repository may drop the frame: lbx-editor mounts `LabShell` around its `SceneCanvas` in place of
`EditorShell`, takes `features={[view, pick, move, resize, edit, arrange]}`, and leaves out the `rotate` and `ingest`
presets ([§16.2](02-outside-it.md#lbx-editor)).

### Viewer

A viewer shows a document and edits nothing. Which component draws it depends on whether the viewer takes input:

| Component | From | Input | Its own GL context |
|---|---|---|---|
| `SceneCanvas` with no `features` | `@weasel-js/core` | None but bindings the app adds; the dispatcher is still mounted | Yes |
| `SceneCanvas` with `features={[view]}` | `@weasel-js/core`, `view` from `@weasel-js/core/presets` | Wheel pan and zoom, pinch, the zoom keys, edge pan, and the hand tool (H, or hold Space) | Yes |
| `SceneViewCanvas` | `@weasel-js/core` | None: pointer-inert | Yes, or a worker's (`worker`) |
| `CanvasView` | `@weasel-js/core` | Routed to it | No: a second camera over a `SceneCanvas`'s surface |

Rules that bite:

- **A canvas with no presets** renders its scene and keeps a selection that no input sets: no tools, no standard
  actions or their keys, no clipboard, no drop or paste, and no selection chrome. Undo and redo are registered on
  every canvas whatever its presets (`BASELINE_ACTIONS`).
- **The selection of a canvas no preset builds one for** is `viewerSelection(scene)`: it reads what the scene's
  store holds and ignores every write from the canvas. The app and undo can still move it. A `SelectionApi` passed
  as `selection` replaces it.
- **`selectable={false}`** wraps whichever selection the canvas has in `readOnlySelection`, so no click, marquee,
  lasso, action, tool, or op committed through the canvas's adapter writes it. The consumer's own `SelectionApi`
  still writes, and the canvas draws what it holds. The default is `true`.
- **`view` enables wheel pan and zoom, pinch, zoom keys, edge pan, and the hand tool.** A hand tool mounted alone also enables drag panning. `viewport` configures the preset.
- **`SceneViewCanvas`** paints through its frame loop rather than from React; its first paint on mount is
  synchronous, and nothing paints while it is off screen or the tab is hidden. With `worker`, a function returning
  a `Worker` whose module calls `serveSceneRender`, the worker paints into the canvas and the page sends only what
  changed. A function cannot cross to a worker, so `drawOne`, node shapes, fonts, and shaders are the worker
  module's to set up.

`SceneViewCanvasProps` is the common props joined with either `PagePaintedView` (the page paints) or
`WorkerPaintedView` (a worker paints); each side's props are `undefined` on the other.

| Prop | Type | Default | Meaning |
|---|---|---|---|
| `scene` | `Scene<TData, TLayer, TPose>` | required | Subscribed to; the view repaints when it changes. |
| `view` | `View` | required | The camera, applied to the scene and `extraCommands` through the renderer's group transform. |
| `width`, `height` | `number`, CSS pixels | fill the parent | Omit either and the element fills its parent. |
| `alphaFor` | `(id: string) => number` | `() => 1` | Per-id alpha, as the scene slot's `alphaFor` on `SceneCanvas`. A worker view calls it on the page and sends the alphas that changed. |
| `redrawOn` | `readonly RedrawSource[]` | none | State outside the scene the paint reads; each source repaints the view when it notifies. |
| `extraCommands` | `ReadonlyArray<DrawCommand>` | none | Commands drawn after the scene, in the same view transform. |
| `layerVisibility`, `layerOrder` | keyed `scene:<layerId>` | all shown, scene order | Hide layers or reorder them in this view only. |
| `cull` | `boolean` | `false` | Skip nodes and commands that cannot reach the view. |
| `dpr` | `number` | `window.devicePixelRatio`, read per paint | Device-pixel ratio. |
| `className`, `canvasRef` | | | A class for the `<canvas>`, and a ref to it, for the app's own listeners or `toBlob`. |
| `input` | `boolean` | `false` | Whether the app takes pointer input on the canvas, which keeps touch from the page's own panning and zoom. |
| `drawOne` | `SceneViewDrawOne` | `defaultDrawOne` | Page only. Per-node draw callback; the default paints with the registered node painters. |
| `paintBounds` | function | `defaultPaintBounds` when `drawOne` is the default | Page only. Where `drawOne`'s output for a node can reach. |
| `animator` | `Animator` | none | Page only. The view repaints on its ticks and paints its `colorOverrides` and `trimOverrides`. |
| `backend` | `CanvasBackend` | the nearest `CanvasBackendProvider`'s, else `'webgl2'` | Page only. Read once, when the first renderer is built. |
| `camera` | `View` or `null` | `view` | Page only. Where parallax layers are placed from; `null` draws every layer at its world pose. |
| `worker` | `() => Worker` | | Worker only. Called once per mount; the worker stops on unmount. |
| `workerRef` | `Ref<WorkerCanvasHandle>` | | Worker only. Reads what the worker's canvas shows, reaches its animator, and reports `status`; `restart` starts a new worker. |
| `workerTimeout` | `number`, ms | `10000` | Worker only. How long a frame, snapshot, or id read waits; a worker silent for twice this fails as `unresponsive`. `Infinity` waits. |
| `clock` | `FollowedClock` | page frame times | Worker only. The clock the worker's animations follow. |

A viewer with no screen at all renders to pixels: `renderSceneToPixels` from core's root in a browser, or
`createNodeRasterHost` from `@weasel-js/headless`, which runs it in a headless Chromium page from Node.

### Lab

A lab is labkit's `Lab` with instruments; the frame is [§13.2](../13-app-frames/02-labs.md). Three of the labs in
[§16.2](02-outside-it.md) take no scene at all: segmento's views are SVG and a 2D canvas it paints itself, agnew
draws with three.js, and tracey's lab uses labkit's canvas layers. A lab can be the product: agnew's is deployed as
the project's site and opens presenting, the picture alone, under `?bare`.

### Dashboard

A dashboard shows live data in the UI kit. skulkr's dashboard builds a scene from that data with `createScene`, syncs
it inside `scene.untracked` so no refresh enters history, and keeps node ids so the selection survives a refresh. Its
map is a `SceneCanvas` with `features={[pick]}` from `@weasel-js/editing/presets`, traded for `outline` and core's
`view` when the viewer turns on zooming; there is no frame, no saving, and no preset that edits
([§16.2](02-outside-it.md#skulkrs-dashboard)).

### Player

A player is the distributable for what a composer makes. It loads a document, draws it, and may play it; it ships
no authoring code. tracey is the limit case: its manifest has no `dependencies`, weasel is in `devDependencies` and
among its optional peers, and its runtime entry, `tracey`, needs nothing. weasel works at build time. `tracey/bake`
measures the paths with `@weasel-js/geom` and `@weasel-js/svg`, and the runtime reads the JSON the bake wrote;
`tracey/compile` writes a file that plays by itself, with `@weasel-js/animator`, `geom`, `lottie`, and `svg`.

## Composer and player in practice

**Package lines are drawn where a player would cut** (the root `CLAUDE.md`, "What gets its own package"). Playing,
rendering, or loading a document must not pull in authoring: editing, tools, chrome, prefs, and devtools. A feature
split into a runtime half and an authoring half puts them in separate packages or subpaths, never one barrel, and a
design that makes a player install the composer's dependencies is wrong on those grounds alone. Each manifest
declares `weasel.tier`, and `npm run check:tiers` holds it to the dependency graph
([§1.2](../01-orientation/02-packages.md#tiers)).

### Where a player stops

| A player needs | It imports | React | Runs |
|---|---|---|---|
| To read a saved scene | `decodeSnapshot` or `parseSnapshot` from `@weasel-js/core/json` | None | Anywhere, Node included |
| To read the document envelope (a scene paired with its history) | `decodeSceneDocument` from `@weasel-js/core` | Yes: the envelope is typed against the scene, whose types reach React, so `core/json` leaves it out | A browser |
| Geometry | `@weasel-js/geom`, and `@weasel-js/core/math` for pose descriptors | None | Anywhere |
| To draw commands with no scene | `WeaselRenderer` from `@weasel-js/renderer`, or `DrawCanvas` from `@weasel-js/core` | None for the renderer; React for `DrawCanvas` | A browser with WebGL2 |
| To draw a scene | `SceneViewCanvas`, or `SceneCanvas` with `view` from `@weasel-js/core/presets` | Yes | A browser with WebGL2 |
| To paint a scene in a worker | `<SceneViewCanvas worker>` on the page, `serveSceneRender` from `@weasel-js/core/render-worker` in the worker | The worker's entry reaches no component | A browser with WebGL2 |
| A scene as pixels | `renderSceneToPixels` from `@weasel-js/core`; `@weasel-js/headless` from Node | Through core's root | A browser, or headless Chromium |
| To play a feature with an authoring half | That feature's runtime half: prefs' root and `/react`, `prefs-schema`, replay's root, editing's `/engine` | Per entry ([§15.2](../15-extending/02-shipping-a-feature.md#runtime-and-authoring-halves)) | |

What a player leaves out:

| Leave out | Why |
|---|---|
| `@weasel-js/editing` root and `@weasel-js/editing/presets` | Editing for a 2D canvas; a bundle keeps only the presets an app names from `/presets` (`check:treeshake`). A viewer takes `view` from `@weasel-js/core/presets` instead, which is the same object. |
| `path-tools`, `text-tools`, `symmetry`, `guides`, `measure` | Tools and editing aids |
| `@weasel-js/editor`, `@weasel-js/labkit`, `@weasel-js/forge` | App frames and the workshop |
| `@weasel-js/devtools` | Tooling |
| `@weasel-js/prefs/edit`, `@weasel-js/prefs-editor` | The schema editor's model, and the editor drawn over it |
| `@weasel-js/replay/canvas` | Binds a recording session to a mounted canvas |

core itself depends on none of these. Its dependencies are `animator`, `cursor`, `geom`, `gestures`, `history`,
`icons`, `modes`, `paint`, `paint-kinds`, `prefs-kernel`, `prefs-schema`, `quantity`, `react`, `registry`, `renderer`,
`routing`, `select`, `stroke`, `text`, and `tiles` under `@weasel-js`, with `earcut` and `polygon-clipping`.

### Measuring what a bundle holds

No check in the repository measures a viewer's or a player's bundle as a whole; there is no size budget for one.
What is measured is that core's packaging lets a bundler drop what an app does not import, and that the entries
promising no React keep that promise. Each runs after `npm run build` against the built `dist`, as a consumer's
bundler resolves it.

| Script | Measures | Fails when |
|---|---|---|
| `npm run check:treeshake` (`scripts/check-treeshake.mjs`) | A one-line consumer entry, bundled and minified with rolldown and with esbuild (code splitting on), React external, its static chunks summed | Importing `asNodeId`, `unionBounds`, `screenToWorld`, or `VERSION` from core ships more than 512 B; `getPaintKind` from `@weasel-js/paint-kinds` carries the mesh paint statically; `@weasel-js/paint-kinds/mesh` does not carry the mesh kind's registration; or `SceneCanvas` with only `select` from `@weasel-js/editing/presets` carries another preset's modules |
| `npm run check:react-free` (`scripts/check-react-free.mjs`) | The built module closure of each entry in `REACT_FREE_ENTRIES` (`scripts/react-free-entries.mjs`), walking workspace siblings to their `dist` | A React specifier appears anywhere in the closure, or an entry or a sibling it reaches is not built |
| `npm run check:needs` (`scripts/check-package-needs.mjs`) | Each React-free entry typechecked with no React types, and with no `lib.dom` unless the entry says `dom: true` | The entry needs React or the DOM |
| `npm run test:smoke:consumer` (`scripts/smoke-consumer-bundle.mjs`) | Every package packed into a tree outside the repository, then a consumer bundled with esbuild, built with Vite, typechecked, and the small consumers under `tests/consumers/` installed and run | A specifier core's `dist` emits is undeclared, a repository path alias leaks into `dist`, or a sibling package is inlined |

The React-free entries, from `REACT_FREE_ENTRIES`:

| Entry | Also free of the DOM |
|---|---|
| `@weasel-js/icons`, `@weasel-js/icons-plugin` | Yes |
| `@weasel-js/core/math`, `@weasel-js/core/json` | Yes |
| `@weasel-js/font/metrics`, `@weasel-js/font/sfnt` | Yes |
| `@weasel-js/text/line-break` | Yes |
| `@weasel-js/diagram/layout` | Yes |
| `@weasel-js/scale`, `@weasel-js/simulation`, `@weasel-js/clock`, `@weasel-js/animator` | Yes |
| `@weasel-js/prefs-schema`, `@weasel-js/prefs-kernel` | Yes |
| `@weasel-js/renderer`, `@weasel-js/dither`, `@weasel-js/pdf`, `@weasel-js/prefs` | No (`dom: true`) |

Rules that bite:

- **Core's barrel reaches React.** Importing `@weasel-js/core`'s root from a Node process pulls React in whether or
  not a component is used; a server takes `core/math` or `core/json`.
- **A source walk cannot answer what a bundle holds.** A leaf that reaches its package's own barrel lands, under
  code splitting, in a chunk the entry then imports. `check:react-free` and `check:treeshake` read the emitted
  graph for that reason, and an in-repository test, which resolves source, stays green when the packaging breaks.
- **One module registering itself at load keeps its whole chunk alive.** `check:treeshake`'s 512 B budget sits just
  above a leaf symbol's size so that a chunked build of core, or one self-registering module kept alive, fails it.
- **Presets are opt-in by import.** A preset the app does not import is not in its bundle, and a `SceneCanvas`
  handed one preset carries that preset's actions, undo and redo, and the actions the built-in tools bind.

To see what a particular viewer ships, the method `check:treeshake` uses applies: bundle the viewer's entry against
the built packages with React external, and read the chunk graph and the module list from the bundler's output.

## Read from

The root `CLAUDE.md` ("What gets its own package") and `package.json` (`scripts`, `prepublishOnly`);
`packages/core/package.json`, `packages/renderer/package.json`, and the manifests' `exports`, `weasel.tier`,
`dependencies`, and `peerDependencies` of `editing`, `export`, `pdf`, `svg`, `headless`, `prefs`, and every other
package's tier and entries; `packages/core/src/index.ts`, `barrel/canvas.ts`, `barrel/viewport.ts`,
`barrel/persistence.ts`, `barrel/input.ts`, `import-shims/presets.ts`, `import-shims/math.ts`,
`import-shims/json.ts`, `import-shims/render-worker.ts`,
`canvas/SceneCanvas/props.ts` (`selection`, `selectable`, `features`), `canvas/SceneCanvas/useCanvasSelection.ts`,
`canvas/SceneCanvas/presets/`, `canvas/sceneView/SceneViewCanvas.tsx`, `canvas/surface/useSurfaceSize.ts`, `canvas/renderWorker/stack/WorkerSceneView.tsx`,
`canvas/subviews/CanvasView.tsx`,
`core/selection/viewerSelection.ts`, and `core/selection/readOnlySelection.ts`; `packages/renderer/src/index.ts`;
`packages/editing/src/presets.ts`; `packages/prefs/prefs/src/edit.entry.ts`; `packages/headless/README.md`;
`scripts/check-treeshake.mjs`, `check-react-free.mjs`, `react-free-entries.mjs`, `check-package-needs.mjs`,
`check-bundled-deps.mjs`, `smoke-consumer-bundle.mjs`, and `smoke-consumer-install.mjs`; the pages
[§16.1](01-in-this-repository.md), [§16.2](02-outside-it.md), and [§15.2](../15-extending/02-shipping-a-feature.md);
and the `@weasel-js` imports of `apps/guide-stoat/src` (2026-12-13). Read again on 2026-12-31:
`packages/core/package.json` and `scripts/react-free-entries.mjs`; tracey's `package.json` and `src/compile/clip.ts`
at 4e3e573; agnew's `apps/lab/package.json` at 56e0dba; and skulkr's `dashboard/src/map/Treemap.tsx` at 0c8fb52.

Not yet covered here, and still to be read from the source: `renderSceneToPixels`
and its raster session (`planPixelRender`, `createRasterSession`, `warmRender`), the render worker's client
(`startSceneRenderWorker`), and a measured bundle of a viewer, which no script in the repository produces yet.
