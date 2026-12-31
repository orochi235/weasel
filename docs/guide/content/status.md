<!-- Drawn by scripts/guide-status.mjs from the ontology, the outline, and the pages; edit those, not this. -->

# Status

How far each section of the [ontology](ontology.md) has got: its [reference](reference/index.md) page and the
[guide](outline.md) chapters that cover it. Redrawn whenever a reference page is wired in
(`node scripts/guide-wire-page.mjs`), and by `npm run guide:status -- --write`.

| Axis | Done | Of | |
|---|---:|---:|---:|
| Reference pages written | 137 | 137 | 100% |
| Guide chapters drafted | 58 | 58 | 100% |
| Ontology sections covered by a drafted chapter | 135 | 137 | 99% |

The written pages run to 46,217 lines; 109 of them still list names under
"Not yet covered". No chapter covers §1.4 and §1.5.

## By part

| Part | Sections | Written | Covered by a drafted chapter |
|---|---:|---:|---:|
| [1. Orientation](#1-orientation) | 5 | 5 | 3 |
| [2. Foundations](#2-foundations) | 8 | 8 | 8 |
| [3. The scene](#3-the-scene) | 20 | 20 | 20 |
| [4. Drawing](#4-drawing) | 13 | 13 | 13 |
| [5. Input](#5-input) | 21 | 21 | 21 |
| [6. Editing](#6-editing) | 16 | 16 | 16 |
| [7. Text](#7-text) | 5 | 5 | 5 |
| [8. Motion](#8-motion) | 11 | 11 | 11 |
| [9. Data in and out](#9-data-in-and-out) | 9 | 9 | 9 |
| [10. Other spaces](#10-other-spaces) | 3 | 3 | 3 |
| [11. App chrome](#11-app-chrome) | 8 | 8 | 8 |
| [12. Settings](#12-settings) | 5 | 5 | 5 |
| [13. App frames](#13-app-frames) | 3 | 3 | 3 |
| [14. Tooling](#14-tooling) | 4 | 4 | 4 |
| [15. Extending](#15-extending) | 3 | 3 | 3 |
| [16. Apps](#16-apps) | 3 | 3 | 3 |

In the tables below, **Entries** counts the top-level entries in the ontology section, **Lines** is the
reference page's length, **Open** is how many names its "Not yet covered" paragraph still lists, and
**Guide** names each chapter that covers the section, drafted (✓) or still an outline (○).

## 1. Orientation

| Section | Entries | Reference | Lines | Open | Packages | Guide |
|---|---:|---|---:|---:|---|---|
| [§1.1 What weasel is](ontology.md#11-what-weasel-is) | 4 | [written](reference/01-orientation/01-what-weasel-is.md) | 132 |  | — | [1](01-what-weasel-is.md) ✓ · [51](51-composer-and-player.md) ✓ |
| [§1.2 Packages](ontology.md#12-packages) | 8 | [written](reference/01-orientation/02-packages.md) | 194 |  | — | [1](01-what-weasel-is.md) ✓ · [51](51-composer-and-player.md) ✓ |
| [§1.3 Words with fixed meanings](ontology.md#13-words-with-fixed-meanings) | 9 | [written](reference/01-orientation/03-words-with-fixed-meanings.md) | 122 |  | — | [1](01-what-weasel-is.md) ✓ · [3](03-where-things-are.md) ✓ |
| [§1.4 Conventions](ontology.md#14-conventions) | 5 | [written](reference/01-orientation/04-conventions.md) | 188 |  | — | — |
| [§1.5 Versions and releases](ontology.md#15-versions-and-releases) | 5 | [written](reference/01-orientation/05-versions-and-releases.md) | 176 |  | — | — |

## 2. Foundations

| Section | Entries | Reference | Lines | Open | Packages | Guide |
|---|---:|---|---:|---:|---|---|
| [§2.1 Geometry](ontology.md#21-geometry-geom) | 9 | [written](reference/02-foundations/01-geometry.md) | 544 | 51 | geom | [24](24-paths.md) ✓ |
| [§2.2 Paint and stroke](ontology.md#22-paint-and-stroke-paint-stroke-paint-kinds) | 6 | [written](reference/02-foundations/02-paint-and-stroke.md) | 623 | 3 | paint, stroke, paint-kinds | [4](04-painting.md) ✓ |
| [§2.3 Registries](ontology.md#23-registries-registry) | 5 | [written](reference/02-foundations/03-registries.md) | 212 |  | registry | [49](49-registries.md) ✓ |
| [§2.4 History](ontology.md#24-history-history) | 7 | [written](reference/02-foundations/04-history.md) | 253 |  | history | [6](06-ops.md) ✓ · [7](07-history-and-undo.md) ✓ |
| [§2.5 Numbers with units](ontology.md#25-numbers-with-units-quantity) | 6 | [written](reference/02-foundations/05-numbers-with-units.md) | 325 | 5 | quantity | [20](20-schemas-and-stores.md) ✓ · [23](23-containers-layout-and-pages.md) ✓ |
| [§2.6 Storage](ontology.md#26-storage-storage) | 5 | [written](reference/02-foundations/06-storage.md) | 155 |  | storage | [11](11-saving-and-loading.md) ✓ · [20](20-schemas-and-stores.md) ✓ |
| [§2.7 Shared React pieces](ontology.md#27-shared-react-pieces-react) (React) | 5 | [written](reference/02-foundations/07-shared-react-pieces.md) | 154 | 3 | react | [4](04-painting.md) ✓ |
| [§2.8 Selection as a value](ontology.md#28-selection-as-a-value-select) | 4 | [written](reference/02-foundations/08-selection-as-a-value.md) | 91 |  | select | [8](08-selection-and-groups.md) ✓ |

## 3. The scene

| Section | Entries | Reference | Lines | Open | Packages | Guide |
|---|---:|---|---:|---:|---|---|
| [§3.1 A scene](ontology.md#31-a-scene) | 5 | [written](reference/03-the-scene/01-a-scene.md) | 276 | 11 | core | [2](02-a-scene-and-a-canvas.md) ✓ |
| [§3.2 Nodes](ontology.md#32-nodes) | 6 | [written](reference/03-the-scene/02-nodes.md) | 322 | 4 | core | [2](02-a-scene-and-a-canvas.md) ✓ · [5](05-the-scene-tree.md) ✓ |
| [§3.3 The tree](ontology.md#33-the-tree) | 5 | [written](reference/03-the-scene/03-the-tree.md) | 352 | 10 | core, editing | [5](05-the-scene-tree.md) ✓ |
| [§3.4 Scene layers](ontology.md#34-scene-layers) | 6 | [written](reference/03-the-scene/04-scene-layers.md) | 205 |  | core | [5](05-the-scene-tree.md) ✓ |
| [§3.5 Poses and frames](ontology.md#35-poses-and-frames) | 5 | [written](reference/03-the-scene/05-poses-and-frames.md) | 372 | 16 | core, kernel3d, text | [3](03-where-things-are.md) ✓ · [5](05-the-scene-tree.md) ✓ |
| [§3.6 Pose descriptors](ontology.md#36-pose-descriptors) | 4 | [written](reference/03-the-scene/06-pose-descriptors.md) | 153 | 1 | core, kernel3d | [24](24-paths.md) ✓ |
| [§3.7 Derived nodes](ontology.md#37-derived-nodes) | 8 | [written](reference/03-the-scene/07-derived-nodes.md) | 377 | 6 | core | [25](25-nodes-that-follow-other-nodes.md) ✓ |
| [§3.8 What a container does for its children](ontology.md#38-what-a-container-does-for-its-children) | 5 | [written](reference/03-the-scene/08-what-a-container-does-for-its-children.md) | 285 | 4 | core, quantity | [5](05-the-scene-tree.md) ✓ · [23](23-containers-layout-and-pages.md) ✓ |
| [§3.9 Layout](ontology.md#39-layout) | 5 | [written](reference/03-the-scene/09-layout.md) | 363 | 13 | core, guides | [23](23-containers-layout-and-pages.md) ✓ |
| [§3.10 Pages](ontology.md#310-pages) | 7 | [written](reference/03-the-scene/10-pages.md) | 303 | 3 | core | [23](23-containers-layout-and-pages.md) ✓ |
| [§3.11 Document values](ontology.md#311-document-values) | 2 | [written](reference/03-the-scene/11-document-values.md) | 127 |  | core | [11](11-saving-and-loading.md) ✓ |
| [§3.12 Changing a scene](ontology.md#312-changing-a-scene) | 8 | [written](reference/03-the-scene/12-changing-a-scene.md) | 389 | 2 | core | [6](06-ops.md) ✓ |
| [§3.13 History on a scene](ontology.md#313-history-on-a-scene) | 6 | [written](reference/03-the-scene/13-history-on-a-scene.md) | 249 | 2 | core, history | [7](07-history-and-undo.md) ✓ |
| [§3.14 The change feed](ontology.md#314-the-change-feed) | 5 | [written](reference/03-the-scene/14-the-change-feed.md) | 211 | 1 | core | [25](25-nodes-that-follow-other-nodes.md) ✓ · [36](36-large-scenes.md) ✓ |
| [§3.15 Overrides](ontology.md#315-overrides) | 7 | [written](reference/03-the-scene/15-overrides.md) | 211 | 5 | core | [14](14-drags-and-previews.md) ✓ · [42](42-animating-a-scene.md) ✓ |
| [§3.16 Selection](ontology.md#316-selection) | 7 | [written](reference/03-the-scene/16-selection.md) | 183 | 6 | core, editing, routing, select | [8](08-selection-and-groups.md) ✓ · [38](38-documents-and-editing-sessions.md) ✓ |
| [§3.17 Editing sessions](ontology.md#317-editing-sessions) | 7 | [written](reference/03-the-scene/17-editing-sessions.md) | 142 |  | core | [38](38-documents-and-editing-sessions.md) ✓ |
| [§3.18 The adapter](ontology.md#318-the-adapter) | 5 | [written](reference/03-the-scene/18-the-adapter.md) | 229 | 10 | core | [10](10-deps-and-the-adapter.md) ✓ |
| [§3.19 Saving and loading](ontology.md#319-saving-and-loading) | 8 | [written](reference/03-the-scene/19-saving-and-loading.md) | 325 | 4 | core | [11](11-saving-and-loading.md) ✓ |
| [§3.20 Streaming](ontology.md#320-streaming) | 3 | [written](reference/03-the-scene/20-streaming.md) | 128 |  | core | [36](36-large-scenes.md) ✓ |

## 4. Drawing

| Section | Entries | Reference | Lines | Open | Packages | Guide |
|---|---:|---|---:|---:|---|---|
| [§4.1 Draw commands](ontology.md#41-draw-commands) | 5 | [written](reference/04-drawing/01-draw-commands.md) | 395 | 8 | renderer | [4](04-painting.md) ✓ |
| [§4.2 The renderer](ontology.md#42-the-renderer-renderer) | 11 | [written](reference/04-drawing/02-the-renderer.md) | 449 | 11 | renderer, core | [39](39-the-renderer.md) ✓ |
| [§4.3 Canvases](ontology.md#43-canvases) (React) | 7 | [written](reference/04-drawing/03-canvases.md) | 359 | 13 | core | [2](02-a-scene-and-a-canvas.md) ✓ · [37](37-more-than-one-view.md) ✓ |
| [§4.4 The paint loop](ontology.md#44-the-paint-loop) | 7 | [written](reference/04-drawing/04-the-paint-loop.md) | 267 | 4 | core, react | [4](04-painting.md) ✓ |
| [§4.5 Render layers and slots](ontology.md#45-render-layers-and-slots) | 9 | [written](reference/04-drawing/05-render-layers-and-slots.md) | 373 | 4 | core | [4](04-painting.md) ✓ |
| [§4.6 Painters](ontology.md#46-painters) | 5 | [written](reference/04-drawing/06-painters.md) | 421 | 11 | core, text-tools, measure, diagram | [2](02-a-scene-and-a-canvas.md) ✓ · [4](04-painting.md) ✓ |
| [§4.7 The view](ontology.md#47-the-view) | 12 | [written](reference/04-drawing/07-the-view.md) | 144 | 3 | core | [3](03-where-things-are.md) ✓ · [17](17-presets-and-contributions.md) ✓ |
| [§4.8 Views within a canvas, and parallax](ontology.md#48-views-within-a-canvas-and-parallax) | 8 | [written](reference/04-drawing/08-views-within-a-canvas-and-parallax.md) | 412 | 6 | core, parallax, minimap | [37](37-more-than-one-view.md) ✓ |
| [§4.9 Images, shaders, and effects on nodes](ontology.md#49-images-shaders-and-effects-on-nodes) | 6 | [written](reference/04-drawing/09-images-shaders-and-effects-on-nodes.md) | 377 | 5 | renderer, core, dither | [39](39-the-renderer.md) ✓ |
| [§4.10 Rendering off screen](ontology.md#410-rendering-off-screen) | 5 | [written](reference/04-drawing/10-rendering-off-screen.md) | 276 | 10 | core, headless | [40](40-export-and-rendering-off-screen.md) ✓ |
| [§4.11 Devices](ontology.md#411-devices) | 4 | [written](reference/04-drawing/11-devices.md) | 205 | 2 | core, routing, react | [18](18-picking-affordances-and-cursors.md) ✓ |
| [§4.12 Large scenes](ontology.md#412-large-scenes) | 6 | [written](reference/04-drawing/12-large-scenes.md) | 527 | 10 | core, tiles, renderer | [36](36-large-scenes.md) ✓ |
| [§4.13 The debug overlay](ontology.md#413-the-debug-overlay) | 6 | [written](reference/04-drawing/13-the-debug-overlay.md) | 260 | 8 | core, routing | [50](50-devtools-debugging-and-tests.md) ✓ |

## 5. Input

| Section | Entries | Reference | Lines | Open | Packages | Guide |
|---|---:|---|---:|---:|---|---|
| [§5.1 Gestures](ontology.md#51-gestures) | 7 | [written](reference/05-input/01-gestures.md) | 358 | 5 | gestures, routing, core | [12](12-gestures.md) ✓ |
| [§5.2 Recognizing and matching](ontology.md#52-recognizing-and-matching) | 8 | [written](reference/05-input/02-recognizing-and-matching.md) | 439 | 4 | gestures, routing, core | [12](12-gestures.md) ✓ |
| [§5.3 Actions](ontology.md#53-actions) | 14 | [written](reference/05-input/03-actions.md) | 415 | 8 | routing, core, editing | [9](09-actions.md) ✓ |
| [§5.4 Deps (dependencies)](ontology.md#54-deps-dependencies) | 8 | [written](reference/05-input/04-deps-dependencies.md) | 287 | 14 | routing, core | [10](10-deps-and-the-adapter.md) ✓ |
| [§5.5 Bindings](ontology.md#55-bindings) | 5 | [written](reference/05-input/05-bindings.md) | 329 | 7 | routing, core | [13](13-bindings-and-the-dispatcher.md) ✓ |
| [§5.6 The dispatcher](ontology.md#56-the-dispatcher) | 9 | [written](reference/05-input/06-the-dispatcher.md) | 458 | 15 | routing, core | [13](13-bindings-and-the-dispatcher.md) ✓ |
| [§5.7 Ongoing actions](ontology.md#57-ongoing-actions) | 8 | [written](reference/05-input/07-ongoing-actions.md) | 348 | 7 | routing, core | [14](14-drags-and-previews.md) ✓ |
| [§5.8 Behaviors](ontology.md#58-behaviors) | 6 | [written](reference/05-input/08-behaviors.md) | 421 | 14 | core, editing | [14](14-drags-and-previews.md) ✓ |
| [§5.9 Keys](ontology.md#59-keys) | 5 | [written](reference/05-input/09-keys.md) | 143 | 1 | routing, gestures, core, editor, ui | [15](15-keys-scopes-and-keymaps.md) ✓ |
| [§5.10 Input scopes](ontology.md#510-input-scopes) | 4 | [written](reference/05-input/10-input-scopes.md) | 255 | 4 | routing, core | [15](15-keys-scopes-and-keymaps.md) ✓ · [37](37-more-than-one-view.md) ✓ |
| [§5.11 Keymaps](ontology.md#511-keymaps) | 7 | [written](reference/05-input/11-keymaps.md) | 336 | 3 | routing, ui, core | [15](15-keys-scopes-and-keymaps.md) ✓ |
| [§5.12 Tools](ontology.md#512-tools) | 8 | [written](reference/05-input/12-tools.md) | 448 | 3 | routing, core, editing, path-tools | [16](16-tools.md) ✓ |
| [§5.13 Contributions](ontology.md#513-contributions) | 5 | [written](reference/05-input/13-contributions.md) | 360 | 2 | routing, core, minimap, hud, guides, kernel3d | [17](17-presets-and-contributions.md) ✓ |
| [§5.14 Presets](ontology.md#514-presets) | 8 | [written](reference/05-input/14-presets.md) | 376 | 7 | core, editing, prefs-schema, path-tools, text-tools, guides, diagram | [17](17-presets-and-contributions.md) ✓ |
| [§5.15 Affordances and chrome](ontology.md#515-affordances-and-chrome) | 8 | [written](reference/05-input/15-affordances-and-chrome.md) | 504 | 11 | core, editing, modes | [18](18-picking-affordances-and-cursors.md) ✓ |
| [§5.16 Picking](ontology.md#516-picking) | 9 | [written](reference/05-input/16-picking.md) | 413 | 6 | core, editing, renderer, kernel3d | [18](18-picking-affordances-and-cursors.md) ✓ |
| [§5.17 Cursors](ontology.md#517-cursors) | 4 | [written](reference/05-input/17-cursors.md) | 242 | 2 | cursor, routing, core | [18](18-picking-affordances-and-cursors.md) ✓ · [31](31-themes-icons-and-cursors.md) ✓ |
| [§5.18 Snapping](ontology.md#518-snapping) | 8 | [written](reference/05-input/18-snapping.md) | 457 | 6 | core, geom, guides, path-tools, measure, kernel3d | [19](19-snapping-guides-and-measuring.md) ✓ |
| [§5.19 Modes and capabilities](ontology.md#519-modes-and-capabilities-modes) | 9 | [written](reference/05-input/19-modes-and-capabilities.md) | 509 | 3 | modes, core, path-tools | [29](29-modes-and-capabilities.md) ✓ |
| [§5.20 Content arriving](ontology.md#520-content-arriving) | 6 | [written](reference/05-input/20-content-arriving.md) | 360 | 5 | core, routing, gestures, editing | [27](27-clipboard-drop-and-paste.md) ✓ |
| [§5.21 Menus on a canvas](ontology.md#521-menus-on-a-canvas) | 4 | [written](reference/05-input/21-menus-on-a-canvas.md) | 359 | 7 | routing, core, ui, hud, gestures, editing, editor | [28](28-menus-and-commands.md) ✓ |

## 6. Editing

| Section | Entries | Reference | Lines | Open | Packages | Guide |
|---|---:|---|---:|---:|---|---|
| [§6.1 Selecting](ontology.md#61-selecting-editing) | 5 | [written](reference/06-editing/01-selecting.md) | 370 | 10 | editing, core, kernel3d | [22](22-the-editing-presets.md) ✓ |
| [§6.2 Transforming](ontology.md#62-transforming-editing) | 7 | [written](reference/06-editing/02-transforming.md) | 445 | 7 | editing, core, quantity | [22](22-the-editing-presets.md) ✓ |
| [§6.3 Arranging](ontology.md#63-arranging-editing) | 5 | [written](reference/06-editing/03-arranging.md) | 340 | 5 | editing, core | [22](22-the-editing-presets.md) ✓ |
| [§6.4 Style](ontology.md#64-style-editing) | 4 | [written](reference/06-editing/04-style.md) | 392 | 10 | editing, core, ui, ui-canvas | [22](22-the-editing-presets.md) ✓ |
| [§6.5 Clipboard, duplicate, and delete](ontology.md#65-clipboard-duplicate-and-delete-editing) | 3 | [written](reference/06-editing/05-clipboard-duplicate-and-delete.md) | 375 | 8 | editing, core | [22](22-the-editing-presets.md) ✓ · [27](27-clipboard-drop-and-paste.md) ✓ |
| [§6.6 Making shapes](ontology.md#66-making-shapes-editing) | 7 | [written](reference/06-editing/06-making-shapes.md) | 388 | 6 | editing, core, routing, text-tools | [16](16-tools.md) ✓ |
| [§6.7 Booleans](ontology.md#67-booleans-editing-geombooleans) | 5 | [written](reference/06-editing/07-booleans.md) | 371 | 9 | editing, geom, core, path-tools | [24](24-paths.md) ✓ · [25](25-nodes-that-follow-other-nodes.md) ✓ |
| [§6.8 Paths](ontology.md#68-paths-path-tools) | 15 | [written](reference/06-editing/08-paths.md) | 552 | 12 | path-tools, core, geom | [24](24-paths.md) ✓ |
| [§6.9 Path effects and warps](ontology.md#69-path-effects-and-warps-path-tools) | 6 | [written](reference/06-editing/09-path-effects-and-warps.md) | 355 | 8 | path-tools, core, geom, editing | [25](25-nodes-that-follow-other-nodes.md) ✓ |
| [§6.10 Text on a canvas](ontology.md#610-text-on-a-canvas-text-tools-text-dom) | 6 | [written](reference/06-editing/10-text-on-a-canvas.md) | 369 | 6 | text-tools, text-dom, core, editing | [26](26-text.md) ✓ |
| [§6.11 Placement aids](ontology.md#611-placement-aids-guides) | 4 | [written](reference/06-editing/11-placement-aids.md) | 436 | 4 | guides, ui-canvas, core | [19](19-snapping-guides-and-measuring.md) ✓ |
| [§6.12 Measuring](ontology.md#612-measuring-measure) | 6 | [written](reference/06-editing/12-measuring.md) | 288 |  | measure, core, editing | [19](19-snapping-guides-and-measuring.md) ✓ |
| [§6.13 Symmetry](ontology.md#613-symmetry-symmetry) | 6 | [written](reference/06-editing/13-symmetry.md) | 359 |  | symmetry, core | [25](25-nodes-that-follow-other-nodes.md) ✓ |
| [§6.14 Rigging](ontology.md#614-rigging-rig) | 4 | [written](reference/06-editing/14-rigging.md) | 283 |  | rig, core | [43](43-clips-rigs-and-skins.md) ✓ |
| [§6.15 Brushes and tool options](ontology.md#615-brushes-and-tool-options-brush) | 5 | [written](reference/06-editing/15-brushes-and-tool-options.md) | 159 |  | brush, cursor, routing, path-tools, rig | [21](21-one-schema-every-surface.md) ✓ |
| [§6.16 The last operation](ontology.md#616-the-last-operation) | 8 | [written](reference/06-editing/16-the-last-operation.md) | 250 |  | routing, ui-canvas, editing, path-tools | [21](21-one-schema-every-surface.md) ✓ |

## 7. Text

| Section | Entries | Reference | Lines | Open | Packages | Guide |
|---|---:|---|---:|---:|---|---|
| [§7.1 Runs and styles](ontology.md#71-runs-and-styles-text) | 4 | [written](reference/07-text/01-runs-and-styles.md) | 307 | 1 | text | [26](26-text.md) ✓ |
| [§7.2 Layout and paint](ontology.md#72-layout-and-paint-text) | 6 | [written](reference/07-text/02-layout-and-paint.md) | 391 | 6 | text | [26](26-text.md) ✓ |
| [§7.3 Fonts](ontology.md#73-fonts-font) | 10 | [written](reference/07-text/03-fonts.md) | 414 | 6 | font | [26](26-text.md) ✓ |
| [§7.4 Shaping and direction](ontology.md#74-shaping-and-direction-text-shaping-bidi) | 4 | [written](reference/07-text/04-shaping-and-direction.md) | 321 | 4 | text-shaping, bidi, text | [26](26-text.md) ✓ |
| [§7.5 Editing text in the DOM](ontology.md#75-editing-text-in-the-dom-text-dom) | 4 | [written](reference/07-text/05-editing-text-in-the-dom.md) | 335 | 6 | text-dom | [26](26-text.md) ✓ |

## 8. Motion

| Section | Entries | Reference | Lines | Open | Packages | Guide |
|---|---:|---|---:|---:|---|---|
| [§8.1 Clocks](ontology.md#81-clocks-clock) | 6 | [written](reference/08-motion/01-clocks.md) | 277 | 2 | clock | [41](41-time-and-the-animator.md) ✓ |
| [§8.2 The animator](ontology.md#82-the-animator-animator) | 5 | [written](reference/08-motion/02-the-animator.md) | 383 | 9 | animator | [41](41-time-and-the-animator.md) ✓ |
| [§8.3 Targets and holds](ontology.md#83-targets-and-holds-animator) | 8 | [written](reference/08-motion/03-targets-and-holds.md) | 337 | 8 | animator | [41](41-time-and-the-animator.md) ✓ |
| [§8.4 Timelines and clips](ontology.md#84-timelines-and-clips-animator) | 5 | [written](reference/08-motion/04-timelines-and-clips.md) | 360 | 5 | animator, core | [43](43-clips-rigs-and-skins.md) ✓ |
| [§8.5 Animating a scene (core)](ontology.md#85-animating-a-scene-core) | 13 | [written](reference/08-motion/05-animating-a-scene.md) | 429 | 8 | core, animator | [42](42-animating-a-scene.md) ✓ |
| [§8.6 Presentation (core)](ontology.md#86-presentation-core) | 2 | [written](reference/08-motion/06-presentation.md) | 194 |  | core | [42](42-animating-a-scene.md) ✓ |
| [§8.7 Rigs and skins](ontology.md#87-rigs-and-skins-animator-core-rig) | 7 | [written](reference/08-motion/07-rigs-and-skins.md) | 331 |  | animator, core, rig | [43](43-clips-rigs-and-skins.md) ✓ |
| [§8.8 Simulation](ontology.md#88-simulation-simulation) | 5 | [written](reference/08-motion/08-simulation.md) | 234 |  | simulation | [46](46-scales-charts-and-simulations.md) ✓ |
| [§8.9 Data joins](ontology.md#89-data-joins-d3) | 3 | [written](reference/08-motion/09-data-joins.md) | 304 |  | d3 | [46](46-scales-charts-and-simulations.md) ✓ |
| [§8.10 Sound](ontology.md#810-sound-audio) | 6 | [written](reference/08-motion/10-sound.md) | 554 | 11 | audio | [44](44-sound.md) ✓ |
| [§8.11 Motion from files](ontology.md#811-motion-from-files) | 3 | [written](reference/08-motion/11-motion-from-files.md) | 290 | 9 | svg, lottie | [43](43-clips-rigs-and-skins.md) ✓ |

## 9. Data in and out

| Section | Entries | Reference | Lines | Open | Packages | Guide |
|---|---:|---|---:|---:|---|---|
| [§9.1 Documents in storage](ontology.md#91-documents-in-storage) | 4 | [written](reference/09-data-in-and-out/01-documents-in-storage.md) | 238 |  | editor, storage, prefs | [32](32-the-editor-frame.md) ✓ |
| [§9.2 Export](ontology.md#92-export-export) | 5 | [written](reference/09-data-in-and-out/02-export.md) | 317 |  | export | [40](40-export-and-rendering-off-screen.md) ✓ |
| [§9.3 SVG](ontology.md#93-svg-svg) | 7 | [written](reference/09-data-in-and-out/03-svg.md) | 496 | 6 | svg | [27](27-clipboard-drop-and-paste.md) ✓ · [40](40-export-and-rendering-off-screen.md) ✓ |
| [§9.4 PDF](ontology.md#94-pdf-pdf) | 3 | [written](reference/09-data-in-and-out/04-pdf.md) | 347 | 5 | pdf | [40](40-export-and-rendering-off-screen.md) ✓ |
| [§9.5 Raster](ontology.md#95-raster) | 5 | [written](reference/09-data-in-and-out/05-raster.md) | 291 | 5 | export, headless | [40](40-export-and-rendering-off-screen.md) ✓ |
| [§9.6 Print and one-bit output](ontology.md#96-print-and-one-bit-output-dither-p-touch) | 4 | [written](reference/09-data-in-and-out/06-print-and-one-bit-output.md) | 393 | 4 | dither, p-touch | [40](40-export-and-rendering-off-screen.md) ✓ · [56](56-lbx-editor.md) ✓ |
| [§9.7 Lottie](ontology.md#97-lottie-lottie) | 3 | [written](reference/09-data-in-and-out/07-lottie.md) | 365 | 4 | lottie | [43](43-clips-rigs-and-skins.md) ✓ |
| [§9.8 Diagram files](ontology.md#98-diagram-files-diagram-formats) | 4 | [written](reference/09-data-in-and-out/08-diagram-files.md) | 415 | 10 | diagram-formats | [47](47-diagrams.md) ✓ |
| [§9.9 Recorded input](ontology.md#99-recorded-input-replay) | 5 | [written](reference/09-data-in-and-out/09-recorded-input.md) | 413 |  | replay | [50](50-devtools-debugging-and-tests.md) ✓ |

## 10. Other spaces

| Section | Entries | Reference | Lines | Open | Packages | Guide |
|---|---:|---|---:|---:|---|---|
| [§10.1 3D](ontology.md#101-3d-kernel3d-geom3d) | 18 | [written](reference/10-other-spaces/01-3d.md) | 456 | 10 | kernel3d, geom | [45](45-3d.md) ✓ |
| [§10.2 Scales and charts](ontology.md#102-scales-and-charts-scale-plot) | 9 | [written](reference/10-other-spaces/02-scales-and-charts.md) | 360 | 4 | scale, plot | [46](46-scales-charts-and-simulations.md) ✓ · [53](53-weaselchart.md) ✓ |
| [§10.3 Diagrams](ontology.md#103-diagrams-diagram-diagram-elk) | 16 | [written](reference/10-other-spaces/03-diagrams.md) | 464 | 13 | diagram, diagram-elk | [47](47-diagrams.md) ✓ · [53](53-weaselchart.md) ✓ |

## 11. App chrome

| Section | Entries | Reference | Lines | Open | Packages | Guide |
|---|---:|---|---:|---:|---|---|
| [§11.1 The UI kit](ontology.md#111-the-ui-kit-ui) (React) | 4 | [written](reference/11-app-chrome/01-the-ui-kit.md) | 569 | 16 | ui | [30](30-the-ui-kit.md) ✓ · [58](58-skulkr-dashboard.md) ✓ |
| [§11.2 Headless behavior](ontology.md#112-headless-behavior-ui-input-ui-logic) | 6 | [written](reference/11-app-chrome/02-headless-behavior.md) | 586 |  | ui-input, ui-logic | [30](30-the-ui-kit.md) ✓ |
| [§11.3 Themes](ontology.md#113-themes-theme) | 11 | [written](reference/11-app-chrome/03-themes.md) | 511 | 9 | theme | [31](31-themes-icons-and-cursors.md) ✓ |
| [§11.4 Icons](ontology.md#114-icons-icons-icons-plugin) | 5 | [written](reference/11-app-chrome/04-icons.md) | 396 | 11 | icons, icons-plugin | [31](31-themes-icons-and-cursors.md) ✓ |
| [§11.5 Menus](ontology.md#115-menus-menu) | 3 | [written](reference/11-app-chrome/05-menus.md) | 331 | 10 | menu | [28](28-menus-and-commands.md) ✓ |
| [§11.6 Widgets on the canvas](ontology.md#116-widgets-on-the-canvas-hud) | 7 | [written](reference/11-app-chrome/06-widgets-on-the-canvas.md) | 475 | 8 | hud | [30](30-the-ui-kit.md) ✓ |
| [§11.7 Components bound to a scene](ontology.md#117-components-bound-to-a-scene-ui-canvas) | 7 | [written](reference/11-app-chrome/07-components-bound-to-a-scene.md) | 388 | 6 | ui-canvas | [30](30-the-ui-kit.md) ✓ |
| [§11.8 The loupe](ontology.md#118-the-loupe-loupe) | 5 | [written](reference/11-app-chrome/08-the-loupe.md) | 391 | 8 | loupe | [30](30-the-ui-kit.md) ✓ |

## 12. Settings

| Section | Entries | Reference | Lines | Open | Packages | Guide |
|---|---:|---|---:|---:|---|---|
| [§12.1 Schemas](ontology.md#121-schemas-prefs-schema) | 10 | [written](reference/12-settings/01-schemas.md) | 504 | 8 | prefs-schema, prefs-kernel | [20](20-schemas-and-stores.md) ✓ |
| [§12.2 Stores](ontology.md#122-stores-prefs) | 10 | [written](reference/12-settings/02-stores.md) | 449 | 6 | prefs | [20](20-schemas-and-stores.md) ✓ · [21](21-one-schema-every-surface.md) ✓ |
| [§12.3 Kit settings](ontology.md#123-kit-settings-react) (React) | 4 | [written](reference/12-settings/03-kit-settings.md) | 241 | 1 | react | [21](21-one-schema-every-surface.md) ✓ |
| [§12.4 One schema, every surface](ontology.md#124-one-schema-every-surface) | 10 | [written](reference/12-settings/04-one-schema-every-surface.md) | 371 | 6 | ui, prefs, prefs-schema | [21](21-one-schema-every-surface.md) ✓ |
| [§12.5 Editing a schema](ontology.md#125-editing-a-schema-prefs-editor) | 6 | [written](reference/12-settings/05-editing-a-schema.md) | 424 | 9 | prefs-editor, prefs | [21](21-one-schema-every-surface.md) ✓ |

## 13. App frames

| Section | Entries | Reference | Lines | Open | Packages | Guide |
|---|---:|---|---:|---:|---|---|
| [§13.1 The editor frame](ontology.md#131-the-editor-frame-editor) | 10 | [written](reference/13-app-frames/01-the-editor-frame.md) | 418 |  | editor | [32](32-the-editor-frame.md) ✓ |
| [§13.2 Labs](ontology.md#132-labs-labkit) | 16 | [written](reference/13-app-frames/02-labs.md) | 467 | 28 | labkit | [33](33-instruments-and-trials.md) ✓ · [34](34-labs-pages-annotations-presenting.md) ✓ · [54](54-segmento.md) ✓ · [55](55-agnew.md) ✓ |
| [§13.3 The component workshop](ontology.md#133-the-component-workshop-forge) | 8 | [written](reference/13-app-frames/03-the-component-workshop.md) | 428 | 11 | forge | [35](35-forge.md) ✓ |

## 14. Tooling

| Section | Entries | Reference | Lines | Open | Packages | Guide |
|---|---:|---|---:|---:|---|---|
| [§14.1 Devtools](ontology.md#141-devtools-devtools) | 4 | [written](reference/14-tooling/01-devtools.md) | 361 | 12 | devtools | [50](50-devtools-debugging-and-tests.md) ✓ |
| [§14.2 Traces](ontology.md#142-traces) | 4 | [written](reference/14-tooling/02-traces.md) | 304 | 5 | routing, core, devtools, history | [50](50-devtools-debugging-and-tests.md) ✓ |
| [§14.3 Debugging aids](ontology.md#143-debugging-aids) | 5 | [written](reference/14-tooling/03-debugging-aids.md) | 206 |  | core | [50](50-devtools-debugging-and-tests.md) ✓ |
| [§14.4 Testing](ontology.md#144-testing) | 7 | [written](reference/14-tooling/04-testing.md) | 309 | 11 | core, routing, forge | [50](50-devtools-debugging-and-tests.md) ✓ |

## 15. Extending

| Section | Entries | Reference | Lines | Open | Packages | Guide |
|---|---:|---|---:|---:|---|---|
| [§15.1 Extension units](ontology.md#151-extension-units) | 25 | [written](reference/15-extending/01-extension-units.md) | 284 | 5 | core | [48](48-extension-units.md) ✓ |
| [§15.2 Shipping a feature](ontology.md#152-shipping-a-feature) | 5 | [written](reference/15-extending/02-shipping-a-feature.md) | 278 | 3 | core | [48](48-extension-units.md) ✓ |
| [§15.3 The registry catalog](ontology.md#153-the-registry-catalog) | 3 | [written](reference/15-extending/03-the-registry-catalog.md) | 262 | 11 | core, registry | [49](49-registries.md) ✓ |

## 16. Apps

| Section | Entries | Reference | Lines | Open | Packages | Guide |
|---|---:|---|---:|---:|---|---|
| [§16.1 In this repository](ontology.md#161-in-this-repository) | 8 | [written](reference/16-apps/01-in-this-repository.md) | 298 | 4 | editor, labkit, forge, devtools | [52](52-weaseldraw.md) ✓ · [53](53-weaselchart.md) ✓ |
| [§16.2 Outside it](ontology.md#162-outside-it) | 5 | [written](reference/16-apps/02-outside-it.md) | 328 | 4 | labkit, ui | [54](54-segmento.md) ✓ · [55](55-agnew.md) ✓ · [56](56-lbx-editor.md) ✓ · [57](57-tracey.md) ✓ · [58](58-skulkr-dashboard.md) ✓ |
| [§16.3 Shapes of app](ontology.md#163-shapes-of-app) | 3 | [written](reference/16-apps/03-shapes-of-app.md) | 237 | 5 | core, renderer | [51](51-composer-and-player.md) ✓ · [57](57-tracey.md) ✓ |
