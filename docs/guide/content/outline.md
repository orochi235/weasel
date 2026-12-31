# The weasel guide: outline

**Status: Chapters 1 to 58 are drafted (2026-12-13), which is every chapter.**

This is the plan for a book-length introduction to weasel. It is for a developer who knows TypeScript and
React, knows at least the basics of computer graphics (coordinate spaces and transforms, paths and Bézier
curves, how a frame gets drawn), and has never seen weasel. It leans on that graphics knowledge rather than
teaching it, and says so where a chapter assumes more.

**Two products (2026-12-12).** The [ontology](ontology.md) organizes everything there is to know about weasel
by subject, the way a reference does, and is the source for both. This guide teaches the same material in an
order a newcomer can follow: each chapter introduces one idea, uses only ideas from earlier chapters, and adds
a step to an example that runs through the whole book. The chapters were derived from the ontology: every
chapter names the ontology sections it teaches, and the [coverage list](#coverage) says which sections no
chapter teaches.

**The order** follows what a reader can do at each point: see a scene (Part I), change it from code (II),
change it by hand (III), expose its settings (IV), assemble an editor (V), build a lab (VI), then scale,
motion, other geometries, and extension (VII–X), and last, real apps (XI).

**The running example** is a diagram editor, *Stoat*, that starts as three rectangles and converges on
WeaselChart (`apps/chart`): its last step *is* `apps/chart`, read in Chapter 53 (decided 2026-12-12, literal
convergence, to be cut back later if it costs too much). Chapter 51 builds a player beside it: a read-only
viewer that loads a saved Stoat file and imports only the runtime half of Stoat's feature.
Chapter 45 (3D) leaves the example, says so, and comes back to it afterward.

**The source leads and the book follows (2026-12-12).** WeaselChart changes for its own reasons, never to
fit a chapter; when it changes, the chapters and Stoat's steps are updated to stay current with it. So a step
planned here that WeaselChart doesn't have is taught with a side example off the Stoat line, unless the app
gains that feature on its own. The examples below are proposals, each to be checked against `apps/chart` when
its chapter is written. By its imports on 2026-12-12, `apps/chart` uses none of `path-tools`, `modes`,
`animator`, `minimap`, `replay`, `kernel3d`, or `simulation`, and creates no editing sessions, so the tables
mark these as side examples: the pen tool (24), a mode (29), two views and the minimap (37), sessions (38),
shaders (39), all of Part VIII (41–44), a force layout (46), ELK layout (47), a packaged feature and a
registry panel (48, 49), session replay (50), and a read-only viewer (51). Part VI's labs are apps of their
own.

Each chapter's page holds its outline as a nested list. The tables here give each chapter's scope, its step
in the example, and the ontology sections it teaches.

---


## Part I — A first canvas

| Chapter | What it teaches | The example | Ontology |
|---|---|---|---|
| [1. What weasel is](01-what-weasel-is.md) | What the engine owns and what an app brings; packages and tiers; composers and players; why the scene graph is not limited to 2D. | None yet. A map of what Stoat will become. | [§1.1](ontology.md#11-what-weasel-is), [§1.2](ontology.md#12-packages), [§1.3](ontology.md#13-words-with-fixed-meanings) |
| [2. A scene and a canvas](02-a-scene-and-a-canvas.md) | `useScene`, a node's fields, `<SceneCanvas>`, and the default painter. | Three boxes on a canvas, with no interaction. | [§3.1](ontology.md#31-a-scene), [§3.2](ontology.md#32-nodes), [§4.3](ontology.md#43-canvases), [§4.6](ontology.md#46-painters) |
| [3. Where things are: poses, world, and view](03-where-things-are.md) | A pose is a node's geometry; the view is the transform between the world and the screen; four words for four surfaces. | Stoat gets a page of a fixed size, and buttons that pan, zoom, and fit the view in code. | [§1.3](ontology.md#13-words-with-fixed-meanings), [§3.5](ontology.md#35-poses-and-frames), [§4.7](ontology.md#47-the-view) |
| [4. Painting](04-painting.md) | Painters return draw commands; the canvas paints on its own frame, apart from React; render layers stack in slots; paints and strokes are data. | Stoat draws its own boxes with a fill, a stroke, and a label, over a grid. | [§2.2](ontology.md#22-paint-and-stroke-paint-stroke-paint-kinds), [§2.7](ontology.md#27-shared-react-pieces-react), [§4.1](ontology.md#41-draw-commands), [§4.4](ontology.md#44-the-paint-loop), [§4.5](ontology.md#45-render-layers-and-slots), [§4.6](ontology.md#46-painters) |

## Part II — The document

Everything that changes a document goes through one pipeline: an action decides what to do, ops make the change,
history records it, and the result can be saved and loaded again. This part builds the document's structure, then
follows that pipeline.

| Chapter | What it teaches | The example | Ontology |
|---|---|---|---|
| [5. The scene tree](05-the-scene-tree.md) | Nodes form a tree on layers: marks and groups, parents and children, local poses and frames, order, locks, and clips. | Each box's label becomes its child, a locked backdrop sits on a layer of its own, and two boxes go into a group that moves as one. | [§3.2](ontology.md#32-nodes), [§3.3](ontology.md#33-the-tree), [§3.4](ontology.md#34-scene-layers), [§3.5](ontology.md#35-poses-and-frames), [§3.8](ontology.md#38-what-a-container-does-for-its-children) |
| [6. Ops](06-ops.md) | An op is an invertible mutation; code changes the scene through ops and batches so every change can be undone and observed. | Buttons that add, delete, and recolor boxes. | [§2.4](ontology.md#24-history-history), [§3.12](ontology.md#312-changing-a-scene) |
| [7. History and undo](07-history-and-undo.md) | One history per document: undo and redo, coalescing, journals, what an entry restores, and keeping history with the file. | Undo and redo buttons and a history list in Stoat; a color slider's drag undone as one step. | [§2.4](ontology.md#24-history-history), [§3.13](ontology.md#313-history-on-a-scene) |
| [8. Selection and groups](08-selection-and-groups.md) | Selection is a transient set of ids that undo restores; a group is a node. Click policy belongs to the selection. | Select boxes from a list beside the canvas; group and ungroup the selection. | [§2.8](ontology.md#28-selection-as-a-value-select), [§3.16](ontology.md#316-selection) |
| [9. Actions](09-actions.md) | An action is what the user means to do, declared once and run the same way from a button, a menu, a key, or a drag. | Delete, duplicate, and group become actions that Stoat's buttons trigger, each disabled when it cannot run. | [§5.3](ontology.md#53-actions) |
| [10. Deps and the adapter](10-deps-and-the-adapter.md) | An action asks for live state by name; the canvas answers. The adapter is what the interaction layer reads and writes a scene through. | A "paint with the current color" action reads an app-owned color through a dep of Stoat's own. | [§3.18](ontology.md#318-the-adapter), [§5.4](ontology.md#54-deps-dependencies) |
| [11. Saving and loading](11-saving-and-loading.md) | A scene serializes to JSON and back, with its history, its document values, and its versions. | Stoat saves to a file and reopens it with its undo history; a grid setting travels with the document. | [§2.6](ontology.md#26-storage-storage), [§3.11](ontology.md#311-document-values), [§3.19](ontology.md#319-saving-and-loading) |

## Part III — Input

| Chapter | What it teaches | The example | Ontology |
|---|---|---|---|
| [12. Gestures](12-gestures.md) | A gesture is the form input takes. Specs describe one, routes write a spec as a string, and a recognizer turns pointer samples into events. | A panel that logs every gesture the Stoat canvas sees, as routes. | [§5.1](ontology.md#51-gestures), [§5.2](ontology.md#52-recognizing-and-matching) |
| [13. Bindings and the dispatcher](13-bindings-and-the-dispatcher.md) | A binding pairs a gesture with an action. The dispatcher decides which binding wins, the same way for every input. | A click selects a box, a click on empty canvas clears, and Delete deletes, each a binding; a trace shows why each won. | [§5.5](ontology.md#55-bindings), [§5.6](ontology.md#56-the-dispatcher) |
| [14. Drags: ongoing actions and previews](14-drags-and-previews.md) | An action that runs over a drag holds a handle, shows its work through overrides, and writes the document once. | Stoat moves and resizes by dragging, with a live preview and one undo step per drag. | [§3.15](ontology.md#315-overrides), [§5.7](ontology.md#57-ongoing-actions), [§5.8](ontology.md#58-behaviors) |
| [15. Keys, scopes, and keymaps](15-keys-scopes-and-keymaps.md) | Keys are bindings; each canvas has its own input scope; a keymap is a set of bindings behind a leader key. | Keyboard shortcuts for Stoat's commands, two canvases that keep their keys apart, and an Arrange keymap. | [§5.9](ontology.md#59-keys), [§5.10](ontology.md#510-input-scopes), [§5.11](ontology.md#511-keymaps) |
| [16. Tools](16-tools.md) | A tool is a declarative shell: a list of bindings that are live while it is active or its key is held. | A tool palette for Stoat with a select tool, a box tool, and a hand tool held on Space. | [§5.12](ontology.md#512-tools), [§6.6](ontology.md#66-making-shapes-editing) |
| [17. Presets and contributions](17-presets-and-contributions.md) | Behavior ships in presets a canvas turns on through `features`, and in contributions that attach to a surface. | Stoat swaps its hand-built bindings for `presets.draw`, and packages its painters, box tool, and `insert` dep as a preset of its own. | [§5.13](ontology.md#513-contributions), [§5.14](ontology.md#514-presets), [§4.7](ontology.md#47-the-view) |
| [18. Picking, affordances, and cursors](18-picking-affordances-and-cursors.md) | What is under the pointer, the handles drawn around a selection, and a cursor that predicts what a drag would do. | Stoat gets a connection handle on each selected box, picked ahead of any tool, with a cursor of its own. | [§4.11](ontology.md#411-devices), [§5.15](ontology.md#515-affordances-and-chrome), [§5.16](ontology.md#516-picking), [§5.17](ontology.md#517-cursors) |
| [19. Snapping, guides, and measuring](19-snapping-guides-and-measuring.md) | One snap session ranks every source together; grids, rulers, guides, alignment, and measurements plug into it. | Stoat snaps to its grid and to other boxes, with alignment guides and rulers. | [§5.18](ontology.md#518-snapping), [§6.11](ontology.md#611-placement-aids-guides), [§6.12](ontology.md#612-measuring-measure) |

## Part IV — Preferences and parameters

One kind of schema describes every setting in weasel: an app's preferences, a tool's options, an action's
parameters, a node's properties, a lab's controls. This part comes before the editor because every panel in Part V
is drawn from one.

| Chapter | What it teaches | The example | Ontology |
|---|---|---|---|
| [20. Schemas and stores](20-schemas-and-stores.md) | A prefs schema declares settings as plain data; a store keeps their values across reloads; quantities give numbers units. | Stoat gets preferences for its grid, its default colors, and its snapping, kept across reloads. | [§2.5](ontology.md#25-numbers-with-units-quantity), [§2.6](ontology.md#26-storage-storage), [§12.1](ontology.md#121-schemas-prefs-schema), [§12.2](ontology.md#122-stores-prefs) |
| [21. One schema, every surface](21-one-schema-every-surface.md) | The same schema draws a preferences dialog, an inspector, a tool's options, an action's parameters, a menu, and a toolbar. | Stoat gets a preferences dialog, an inspector for the selected box, an options bar for the box tool, and a last-operation panel. | [§6.15](ontology.md#615-brushes-and-tool-options-brush), [§6.16](ontology.md#616-the-last-operation), [§12.2](ontology.md#122-stores-prefs), [§12.3](ontology.md#123-kit-settings-react), [§12.4](ontology.md#124-one-schema-every-surface), [§12.5](ontology.md#125-editing-a-schema-prefs-editor) |

## Part V — Building an editor

| Chapter | What it teaches | The example | Ontology |
|---|---|---|---|
| [22. The editing presets](22-the-editing-presets.md) | What `@weasel-js/editing` gives a canvas: transforming, arranging, and styling the selection. | Stoat, which has had rotate, align, distribute, and reorder since `presets.draw` in Chapter 17, gets an arrange menu and a fill and stroke editor. | [§6.1](ontology.md#61-selecting-editing), [§6.2](ontology.md#62-transforming-editing), [§6.3](ontology.md#63-arranging-editing), [§6.4](ontology.md#64-style-editing), [§6.5](ontology.md#65-clipboard-duplicate-and-delete-editing) |
| [23. Containers, layout, and pages](23-containers-layout-and-pages.md) | A container can lay its children out, clip them, give them units, and act as a page; pages form a run with a structure. | Stoat gets a swimlane that lays out the boxes dropped into it, and a second page. | [§3.8](ontology.md#38-what-a-container-does-for-its-children), [§3.9](ontology.md#39-layout), [§3.10](ontology.md#310-pages), [§2.5](ontology.md#25-numbers-with-units-quantity) |
| [24. Paths](24-paths.md) | Path geometry, path poses, the pen and the other path tools, and editing a path's anchors. | A side example: a pen tool, and a connector whose curve is edited by hand. | [§2.1](ontology.md#21-geometry-geom), [§3.6](ontology.md#36-pose-descriptors), [§6.7](ontology.md#67-booleans-editing-geombooleans), [§6.8](ontology.md#68-paths-path-tools) |
| [25. Nodes that follow other nodes](25-nodes-that-follow-other-nodes.md) | A node can compute its pose or its path from other nodes: connectors, live effects, boolean groups, and symmetry. | Stoat gets connectors that stay attached as boxes move. | [§3.7](ontology.md#37-derived-nodes), [§3.14](ontology.md#314-the-change-feed), [§6.7](ontology.md#67-booleans-editing-geombooleans), [§6.9](ontology.md#69-path-effects-and-warps-path-tools), [§6.13](ontology.md#613-symmetry-symmetry) |
| [26. Text](26-text.md) | Text is laid out by an engine with no canvas in it, painted from glyph atlases or outlines, and edited through a DOM overlay. | Stoat's labels become rich text edited in place. | [§6.10](ontology.md#610-text-on-a-canvas-text-tools-text-dom), [§7.1](ontology.md#71-runs-and-styles-text), [§7.2](ontology.md#72-layout-and-paint-text), [§7.3](ontology.md#73-fonts-font), [§7.4](ontology.md#74-shaping-and-direction-text-shaping-bidi), [§7.5](ontology.md#75-editing-text-in-the-dom-text-dom) |
| [27. Clipboard, drop, and paste](27-clipboard-drop-and-paste.md) | Content arrives as gestures: paste, drop, and carry. Handlers turn files and text into nodes. | Stoat pastes boxes between documents, takes dropped images, and gets a stencil palette to drag from. | [§5.20](ontology.md#520-content-arriving), [§6.5](ontology.md#65-clipboard-duplicate-and-delete-editing), [§9.3](ontology.md#93-svg-svg) |
| [28. Menus and commands](28-menus-and-commands.md) | A menu holds no code: its rows name actions. The same data draws a context menu, a menu bar, and a command palette. | Stoat gets a context menu, a menu bar, and a command palette. | [§5.21](ontology.md#521-menus-on-a-canvas), [§11.5](ontology.md#115-menus-menu) |
| [29. Modes and capabilities](29-modes-and-capabilities.md) | A mode says which tools may run; capability tags say what a tool does. The edits made in a mode land on the history as one step when it is left. | A side example: a "connect" mode that dims everything but ports. | [§5.19](ontology.md#519-modes-and-capabilities-modes) |
| [30. The UI kit](30-the-ui-kit.md) | weasel's React components, their shared systems, and the headless logic underneath that the canvas-drawn widgets also use. | Stoat, built from the kit's components since Chapter 3, takes the kit's layout pieces: its toolbars go in a dock, its panels in tabs, and one control is rebuilt on the headless logic. | [§11.1](ontology.md#111-the-ui-kit-ui), [§11.2](ontology.md#112-headless-behavior-ui-input-ui-logic), [§11.6](ontology.md#116-widgets-on-the-canvas-hud), [§11.7](ontology.md#117-components-bound-to-a-scene-ui-canvas), [§11.8](ontology.md#118-the-loupe-loupe) |
| [31. Themes, icons, and cursors](31-themes-icons-and-cursors.md) | Tokens are the one source of appearance, for CSS and for the canvas; icons are named in namespaces; cursors are authored. | Stoat gets a theme of its own with a light and a dark mode that its chrome on the canvas follows, a glyph of its own for its box tool, and a cursor mark of its own. | [§11.3](ontology.md#113-themes-theme), [§11.4](ontology.md#114-icons-icons-icons-plugin), [§5.17](ontology.md#517-cursors) |
| [32. The editor frame](32-the-editor-frame.md) | `@weasel-js/editor` assembles the parts of an editor that are the same in every editor: shell, keys, menus, prefs, sessions, files, pages. | Stoat moves onto `EditorShell`, and gains a session kept across reloads, a New command, and a page strip. | [§9.1](ontology.md#91-documents-in-storage), [§13.1](ontology.md#131-the-editor-frame-editor) |

## Part VI — Labs

A lab is a page where parameters change and something redraws. Labs are how weasel's own features are tuned, and a
second kind of app the engine is built to make.

| Chapter | What it teaches | The example | Ontology |
|---|---|---|---|
| [33. Instruments and trials](33-instruments-and-trials.md) | A lab runs an instrument over a config; a trial is one run. Capabilities add a canvas, a clock, undo, and layers. | A lab that tunes Stoat's connector routing. | [§13.2](ontology.md#132-labs-labkit) |
| [34. Lab pages, annotations, and presenting](34-labs-pages-annotations-presenting.md) | A lab with several pages, marks drawn on a picture, and a lab embedded as a figure. | The routing lab gains a second page, notes pinned to a result, and an embed in this book. | [§13.2](ontology.md#132-labs-labkit) |
| [35. Forge: a workshop for components](35-forge.md) | Forge renders Storybook story files as lab trials: an index, knobs, timelines, and a browser test per story. | Stories for Stoat's inspector panel. | [§13.3](ontology.md#133-the-component-workshop-forge) |

## Part VII — Scaling up

| Chapter | What it teaches | The example | Ontology |
|---|---|---|---|
| [36. Large scenes](36-large-scenes.md) | What keeps a frame's cost tied to what is on screen: the visibility index, level of detail, tiles, streaming, and the render worker. | Stoat opens a document of 50,000 boxes and stays interactive. | [§3.14](ontology.md#314-the-change-feed), [§3.20](ontology.md#320-streaming), [§4.12](ontology.md#412-large-scenes) |
| [37. More than one view](37-more-than-one-view.md) | Several canvases over one scene, views inside a canvas, a minimap, and parallax. | A side example: two views of one Stoat document, and a minimap. | [§4.3](ontology.md#43-canvases), [§4.8](ontology.md#48-views-within-a-canvas-and-parallax), [§5.10](ontology.md#510-input-scopes) |
| [38. Documents and editing sessions](38-documents-and-editing-sessions.md) | A document holds what is saved and undone; a session holds what one editor is doing with it. Separating them gives tabs, split views, and viewers. | A side example: two tabs, each a document with its own history, and two sessions on one of them. | [§3.17](ontology.md#317-editing-sessions), [§3.16](ontology.md#316-selection) |
| [39. The renderer](39-the-renderer.md) | How draw commands become draw calls, and the renderer's own extension points: shader programs, textures, effects, and paint kinds. | A side example: a shadow effect under the page, and a shader-drawn background. | [§4.2](ontology.md#42-the-renderer-renderer), [§4.9](ontology.md#49-images-shaders-and-effects-on-nodes) |
| [40. Export, print, and rendering off screen](40-export-and-rendering-off-screen.md) | A document leaves as SVG, PDF, or pixels through one registry of formats; the same renderer runs with no canvas and from Node. | Stoat exports its pages as SVG, PNG, and PDF. | [§4.10](ontology.md#410-rendering-off-screen), [§9.2](ontology.md#92-export-export), [§9.3](ontology.md#93-svg-svg), [§9.4](ontology.md#94-pdf-pdf), [§9.5](ontology.md#95-raster), [§9.6](ontology.md#96-print-and-one-bit-output-dither-p-touch) |

## Part VIII — Motion

| Chapter | What it teaches | The example | Ontology |
|---|---|---|---|
| [41. Time and the animator](41-time-and-the-animator.md) | Clocks hold time; the animator moves values toward targets on one frame loop. Offsets add, holds stand in, and leaving never moves the value. | A side example: a panel that eases open, and a readout driven by a spring. | [§8.1](ontology.md#81-clocks-clock), [§8.2](ontology.md#82-the-animator-animator), [§8.3](ontology.md#83-targets-and-holds-animator) |
| [42. Animating a scene](42-animating-a-scene.md) | Scene motion is shown through overrides and holds and committed once, so undo, saving, and derived nodes stay correct mid-flight. | A side example: boxes ease in on load, glide when a layout reflows, and the camera eases to a selection. | [§3.15](ontology.md#315-overrides), [§8.5](ontology.md#85-animating-a-scene-core), [§8.6](ontology.md#86-presentation-core) |
| [43. Clips, rigs, and skins](43-clips-rigs-and-skins.md) | A timeline as data is a clip; a rig binds a skeleton to nodes; a skin bends a path by joint weights. | A side example: a jointed character that plays a clip. | [§6.14](ontology.md#614-rigging-rig), [§8.4](ontology.md#84-timelines-and-clips-animator), [§8.7](ontology.md#87-rigs-and-skins-animator-core-rig), [§8.11](ontology.md#811-motion-from-files), [§9.7](ontology.md#97-lottie-lottie) |
| [44. Sound](44-sound.md) | An audio engine that books sound ahead on the audio clock, with synth voices, buses, and positions in space. | A side example: Stoat clicks when a box snaps, and a lab plays a pattern. | [§8.10](ontology.md#810-sound-audio) |

## Part IX — Beyond the page

| Chapter | What it teaches | The example | Ontology |
|---|---|---|---|
| [45. 3D](45-3d.md) | `kernel3d` puts a 3D pose in core's scene and drives core's dispatcher with screen points; each dep builds a ray from its camera. | None: this chapter leaves Stoat for a small 3D scene, and returns to it afterward. | [§10.1](ontology.md#101-3d-kernel3d-geom3d) |
| [46. Scales, charts, and simulations](46-scales-charts-and-simulations.md) | Scales map data to positions; marks are nodes that keep their data; a simulation moves nodes without owning them. | Stoat gets a chart as a node, edited by dragging its bars; a force layout is a side example. | [§8.8](ontology.md#88-simulation-simulation), [§8.9](ontology.md#89-data-joins-d3), [§10.2](ontology.md#102-scales-and-charts-scale-plot) |
| [47. Diagrams](47-diagrams.md) | `@weasel-js/diagram` makes any node a diagram participant: ports, edges that follow, routing, containers, stencils, and layout. | Stoat replaces its own connectors with the diagram package's, and gains stencils and automatic layout. | [§9.8](ontology.md#98-diagram-files-diagram-formats), [§10.3](ontology.md#103-diagrams-diagram-diagram-elk) |

## Part X — Extending the engine

| Chapter | What it teaches | The example | Ontology |
|---|---|---|---|
| [48. Extension units](48-extension-units.md) | The seams an app or package adds to, gathered in one place, and how to ship a feature as a preset. | A side example: Stoat's own pieces (a node kind, a snap source, a behavior, a tool) packaged as one feature. | [§15.1](ontology.md#151-extension-units), [§15.2](ontology.md#152-shipping-a-feature) |
| [49. Registries](49-registries.md) | Where registered things live, who can see them, and how to read a registry back. | A side example: a panel that lists every action, tool, and binding live on the canvas. | [§2.3](ontology.md#23-registries-registry), [§15.3](ontology.md#153-the-registry-catalog) |
| [50. Devtools, debugging, and tests](50-devtools-debugging-and-tests.md) | Seeing why an input did what it did, recording and replaying a session, and testing code built on the engine. | A side example: record a Stoat session and replay it in a test. | [§4.13](ontology.md#413-the-debug-overlay), [§9.9](ontology.md#99-recorded-input-replay), [§14.1](ontology.md#141-devtools-devtools), [§14.2](ontology.md#142-traces), [§14.3](ontology.md#143-debugging-aids), [§14.4](ontology.md#144-testing) |
| [51. Composer and player](51-composer-and-player.md) | Splitting an app into the editor that makes a document and the small runtime that shows it. | A side example: a read-only Stoat viewer, shipped apart from the editor. | [§1.1](ontology.md#11-what-weasel-is), [§1.2](ontology.md#12-packages), [§16.3](ontology.md#163-shapes-of-app) |

## Part XI — Case studies

Each chapter here walks through a real app built on weasel: the decisions that shaped it, what it took from the
engine, what it built for itself, and what it would do differently.

| Chapter | What it teaches | The example | Ontology |
|---|---|---|---|
| [52. WeaselDraw: a general vector editor](52-weaseldraw.md) | An editor that takes nearly all of the engine. | None. | [§16.1](ontology.md#161-in-this-repository) |
| [53. WeaselChart: where Stoat ends up](53-weaselchart.md) | The last step of Stoat is `apps/chart` itself, read whole. | Nothing new: this is the app. | [§16.1](ontology.md#161-in-this-repository), [§10.2](ontology.md#102-scales-and-charts-scale-plot), [§10.3](ontology.md#103-diagrams-diagram-diagram-elk) |
| [54. segmento: a lab for tuning an algorithm](54-segmento.md) | A lab with several pages over one design. | None. | [§16.2](ontology.md#162-outside-it), [§13.2](ontology.md#132-labs-labkit) |
| [55. agnew: a lab for making art](55-agnew.md) | A lab whose output is the product. | None. | [§16.2](ontology.md#162-outside-it), [§13.2](ontology.md#132-labs-labkit) |
| [56. lbx-editor: an editor for someone else's file format](56-lbx-editor.md) | An outside file format mapped onto nodes, in physical units, printed over WebUSB. | None. | [§16.2](ontology.md#162-outside-it), [§9.6](ontology.md#96-print-and-one-bit-output-dither-p-touch) |
| [57. tracey: a player with nothing to install](57-tracey.md) | Geometry done at build time so the runtime ships none of weasel. | None. | [§16.2](ontology.md#162-outside-it), [§16.3](ontology.md#163-shapes-of-app) |
| [58. skulkr's dashboard: live data with no document](58-skulkr-dashboard.md) | An app made of the UI kit and a scene kept as a view of a server's data, with no document. | None. | [§16.2](ontology.md#162-outside-it), [§11.1](ontology.md#111-the-ui-kit-ui) |

The apps in Part XI were chosen to differ from each other: two editors, two labs, and three other shapes.

| App | Authoring or playback | Source of content | Units and output | Engine surface it leans on |
|---|---|---|---|---|
| WeaselDraw | Full authoring | A document the user draws | Page in points; SVG and PDF | Nearly all of it |
| WeaselChart | Full authoring; where Stoat ends up | A diagram the user draws, with charts in it | Pages; SVG, PNG, PDF, and diagram formats such as draw.io and DOT | `editor`, `diagram`, `diagram-formats`, `plot` |
| segmento's lab | A lab tuning an algorithm | A font and a glyph set | Screen; exported designs | `labkit` pages, `font`, `geom` |
| agnew's lab | A lab for art | Parameters | Screen; saved pieces | `labkit`, 3D drawing |
| lbx-editor | Authoring in a fixed domain | An outside file format (`.lbx`) | Points (72 to the inch), shown in millimeters in the status bar; a physical printer | Scene, tools, text, from npm |
| tracey | Playback only, baked at build time | An SVG file | A runtime with no dependencies, a blits patch, or a file that plays itself (CSS, SMIL, or Lottie) | `geom`, `svg`, `animator`, and `lottie` at build time; nothing at runtime, or blits through `tracey/blits` |
| skulkr's dashboard | Read-only and live | A server's listings, asked for again as they change | Screen | `ui`, a scene synced untracked on a `SceneCanvas` with `pick`, `prefs` |

## Appendices

- **A. Glossary**: [glossary.md](glossary.md), written by hand (2026-12-12) with each term linked to its ontology
  section and chapter. It was to be generated from `taxonomy.md`, which lacks many of the words a reader meets
  (viewport, override, preset, dep).
- **B. Package map**: every package, its tier, and the chapter that introduces it.
- **C. Conventions**: naming, tokens, and appearance props (`conventions.md`).

## Coverage

Ontology sections no chapter teaches. Conventions belong to Appendix C; versions and releases are left to
the reference.

- [§1.4](ontology.md#14-conventions) Conventions
- [§1.5](ontology.md#15-versions-and-releases) Versions and releases

---

## Decisions

- **Re-derived from the ontology (2026-12-12).** The chapter list grew from 41 to 58. New chapters: the scene
  tree (5), drags and previews (14), keys, scopes, and keymaps (15), presets and contributions (17), the
  editing presets (22), containers, layout, and pages (23), nodes that follow other nodes (25), clipboard,
  drop, and paste (27), menus and commands (28), modes (29), the UI kit (30), themes, icons, and cursors (31),
  forge (35), export and off-screen rendering (40), animating a scene (42), sound (44), and registries (49).
  Charts and diagrams split into Chapters 46 and 47; documents and editing sessions moved from Part II to
  Part VII (38), after more than one view.

## Open questions

- **Which case studies:** none of them is a game. collego (nested rectangles in millimeters with a snap grid
  on each axis) is a candidate for another editor. Case studies of apps outside this repo go stale faster,
  since nothing here tests them.
- **Length:** 58 chapters is long for an introduction. Parts VII–X could become a second volume, or their
  chapters could shrink to pointers into the reference once it is written out.
