# The weasel ontology

**Status: an outline (2026-12-12). Every entry names a thing weasel has, and most say what it is in a line.
A section with a "Written up" link under its heading has a page in the [reference](reference/index.md).**

This is a map of everything there is to know about weasel, organized by subject the way a reference manual
would be. It is for whoever writes or plans documentation: the [guide's chapters](outline.md) are drawn from
it, and a reference manual would follow its sections directly. It answers "what exists, and where does it
belong?", not "what should I learn first?". The guide answers that one, and orders the same material for a
newcomer. The [reference](reference/index.md) is this map written out, a page per section, and has begun.

It was built from the source (2026-12-12), not from the earlier chapter outlines. Section numbers are stable
handles for citing an area (`§5.6` is the dispatcher); the entries under them are in dependency order where
one exists, so a section can be read top to bottom. A package named in parentheses is `@weasel-js/<name>`.

| Part | What it holds |
|---|---|
| [1. Orientation](#1-orientation) | What weasel is, how its packages divide, and the words with fixed meanings |
| [2. Foundations](#2-foundations) | The packages that need no scene: geometry, paint, registries, history, units, storage |
| [3. The scene](#3-the-scene) | The document: nodes, the tree, poses, layout, pages, changes, history, selection, saving |
| [4. Drawing](#4-drawing) | Draw commands, the renderer, canvases, layers, painters, the view, and large scenes |
| [5. Input](#5-input) | Gestures, actions, deps, bindings, the dispatcher, tools, presets, chrome, picking, snapping |
| [6. Editing](#6-editing) | What the editing packages add to a canvas: transforms, style, paths, text, placement aids |
| [7. Text](#7-text) | The text engine under every canvas and control: runs, layout, fonts, shaping, bidi |
| [8. Motion](#8-motion) | Clocks, the animator, animating a scene, clips, rigs, simulation, and sound |
| [9. Data in and out](#9-data-in-and-out) | Storage, SVG, PDF, raster, print, Lottie, and recorded input |
| [10. Other spaces](#10-other-spaces) | 3D, charts, and diagrams on the same scene graph |
| [11. App chrome](#11-app-chrome) | The React UI kit, its headless layers, themes, icons, menus, and canvas-drawn widgets |
| [12. Settings](#12-settings) | Preferences schemas, stores, and every surface drawn from one |
| [13. App frames](#13-app-frames) | The editor shell, labs, and the component workshop |
| [14. Tooling](#14-tooling) | Devtools, the debug overlay, traces, and testing |
| [15. Extending](#15-extending) | Every seam an app or package plugs into, and the registries behind them |
| [16. Apps](#16-apps) | The apps built on weasel, in this repository and outside it |

---

## 1. Orientation

### 1.1 What weasel is

Written up: [What weasel is](reference/01-orientation/01-what-weasel-is.md).

- **An engine that ships with a widget kit.** It supplies the machinery editors, viewers, labs, and charts
  are built from; the app decides what its objects are.
    - The kit that ships with it: the UI kit, menus, components bound to a scene, widgets on the canvas, and
      the editor frame (Parts 11 and 13).
    - The usual shape of an app: rendered viewports inside DOM chrome built from React components.
    - What the engine owns: the scene, the view, input routing, changes and undo, rendering, and settings.
    - What the app brings: node data, pose shapes, painters, and which gestures do what.
    - Defaults at every seam: a minimal app supplies node data alone.
- **One pipeline.** Input becomes a gesture; a binding pairs it with an action; the action writes ops; ops
  change the scene and are recorded in history; the canvas repaints. Every later part is a stage of it.
- **Not limited to 2D.** Core draws in 2D, but the scene is generic over its pose and the dispatcher hands
  actions two numbers; a 3D host builds rays from its own camera (§10.1).
    - The dimension seam: layouts, scales, axes, and marks answer positions as the geometry they live in.
- **Scope.** Features go in as engine surface, general and composable, never as the minimum one app needed.

### 1.2 Packages

Written up: [Packages](reference/01-orientation/02-packages.md).

- **One scope, one version.** Every package is `@weasel-js/*`, released together.
- **Tiers** (`weasel.tier` in each manifest; `npm run check:tiers`, `npm run graph:packages`).
    - `base`: core depends on it, and it works without the rest of weasel.
    - `core`: the scene graph, the canvas, the view, and the action pipeline.
    - `plugin`: a feature a canvas takes in through core's or the renderer's extension points.
    - `other`: format readers and writers, app frames, and libraries that stand beside the engine.
- **What earns a package.** Functionality that needs no other weasel package, or a well-defined functional
  area; a tool lives with the action family it binds.
- **Entry points.** A root entry with no React where a `/react` seam sits beside it; `/presets` for a
  package's ready-made presets (`editing/presets`); subpaths for a part with an optional peer
  (`geom/booleans`) or one that runs where the whole package cannot (`core/math`); `core/ops` and
  `core/engine`.
- **Composer and player.** Package lines fall where a distributable player would cut: loading, playing, and
  rendering never pull in authoring.
- **Singletons as peers.** Module-global registries (content handlers, paint kinds, painters, markers) mean
  one copy of core per page; packages that draw take core as a peer. `registry` is the one package inlined
  instead.
- **Outside kernels.** blits (`@msb235/blits`) computes animation values; it is not a `@weasel-js` package
  (§8.2).
- **The package map.** Every package with its tier, what it needs at runtime, and the section that covers it.

### 1.3 Words with fixed meanings

Written up: [Words with fixed meanings](reference/01-orientation/03-words-with-fixed-meanings.md).

- **Surface words.** Workspace (the area around the page), canvas (the `<canvas>` element), document or page
  (the paper drawn on the canvas), scene (the tree; logical, not visual), viewport (the part of the world a
  canvas shows; its state is a view, §4.7).
- **The glossary.** Every fixed word in alphabetical order, with where it is taught: [glossary](glossary.md).
- **Input words.** Gesture (the form input takes), action (what the user means to do), interaction (a gesture
  bound to an action), binding (the pairing).
- **Tree words.** Mark (a node that draws itself), group (a node that draws nothing of its own), leaf (a node
  with no children), container (a node that frames or lays out children).
- **Group is not selection.** A group is a persistent node; a selection is a transient set of ids.
- **Params.** The settings-editing surfaces as a family (`PropertyPanel`, `Prefs`, `SelectionPanel`, labkit's
  `ControlPanel`).
- **Feature, preset, domain.** A preset turns behavior on for one canvas through the `features` prop; a
  domain is a source directory; neither is drawn from the other.
- **Consumer-side and dev-side vocabulary.** What an app wires (contribution, tool, layer, op, action) and how
  the kit's own source is organized (domain, primitive, role taxonomy: `api`, `attrs`, `layers`).
- **Kit.** The engine's own shipped surface, as in "kit action", "kit op" (`kit:*` is reserved), "kit setting".

### 1.4 Conventions

Written up: [Conventions](reference/01-orientation/04-conventions.md).

- **Naming.** Query functions (`xOf`, `xAt`, `xFor`, `xIn`), builders (`create…`), lookups that throw
  (`require…`), hooks (`use…`), options bags (`*Options`), preset names, and action, binding, and chrome ids
  (`viewport.dragPan`, `path-edit.comb`).
- **Defaults.** A default can be passed explicitly; an action's tunable numbers are its params; a value set
  once for every component is a kit setting.
- **Styling.** Design tokens as CSS custom properties, appearance props, and panel-label properties
  (`--wzl-params-label-*`).
- **Numbers.** Equal-width figures from one `.numeric` class, aligned to the end of a table cell, with a
  floor on a figure cell's width.
- **Frame loops and timers.** Every loop runs behind `useVisibleRaf`; a computed delay waits through `after`.

### 1.5 Versions and releases

Written up: [Versions and releases](reference/01-orientation/05-versions-and-releases.md).

- **Changesets.** One per change, at its honest semver level; the release level is chosen when versioning.
- **Version requirements.** A contribution's `requires` names the kit versions it was written against.
- **Saved-data versions.** A scene's serialized version, its document envelope's, and its history form's,
  with node upgrades (§3.19); a prefs store's migrations (§12.2).
- **The running version.** `VERSION` from core.
- **Checking a publish.** What landed on the registry, and how to tell.

---

## 2. Foundations

The packages under core. Each is usable alone.

### 2.1 Geometry (`geom`)

Written up: [Geometry](reference/02-foundations/01-geometry.md).

- **Value types.** Loose numbers over point objects in hot paths.
    - `Affine` (six numbers in canvas order), `Box` (a tuple), `Rect` (an object), `View`, `GlMat3`.
    - Building and composing transforms: `translate`, `scale`, `rotate`, `rotateAboutPoint`, `rectToRect`,
      `multiply`, `invert`, `transformPoint`; the `mat3` namespace and `viewToMat3`.
- **Paths.** The one shape type every package shares.
    - `RectPath` and `PolygonPath` (command codes and coordinates in typed arrays, with a fill rule).
    - Building: `PathBuilder`, the shape constructors (`ellipsePath`, `starPath`, `roundRectPath`, …),
      `pathFromD` for SVG path data, `schneiderFit` for cubics fitted to samples within a tolerance.
    - Measuring: bounds, signed area, a point along a path, exact pen-order arc length.
    - Transforming: translate, transform, fit to a rect, reverse.
    - Hit-testing: the filled region, the stroked outline, rect and polygon containment, nearest point.
    - Editing form: anchors with control handles (`pathToAnchors`, `anchorsToPath`); splitting compound paths.
    - Constraints: `PathConstraint` relations, `solvePathConstraints`, `constrainPathEdit`.
- **Curves.** Curve representations over one anchor list (`geom/curves`); interpolating splines and the
  spiro solver, which are root exports.
- **Easings.** Named easing curves (`EASINGS`) and bezier easings, run by blits; spring presets, which are
  data only.
- **Booleans** (`geom/booleans`). Union, subtract, intersect, and exclude on path fills, keeping curves;
  divide, crop, trim, merge, and face arrangement; splitting paths at crossings.
- **Tessellation** (`geom/tessellate`). Fill triangles from a path (earcut).
- **Warps** (`geom/warp`, `geom/warp/pins`). Plane, cloth, and pin warps over geometry.
- **3D math** (`geom/3d`). Vectors, quaternions, 4×4 matrices, rays and their intersections.
- **Any dimension** (`geom/nd`). The snap resolver (§5.18) and a bounding volume hierarchy answering box,
  point, ray, and half-space queries.

### 2.2 Paint and stroke (`paint`, `stroke`, `paint-kinds`)

Written up: [Paint and stroke](reference/02-foundations/02-paint-and-stroke.md).

- **Paint as data.** `Paint`, `Fill`, `Stroke`; nothing in `paint` draws.
    - Solid colors, linear, radial, and conic gradients, a gradient's blend space, tile patterns, image,
      and texture.
    - The `none` and `inherit` states; a child's `'inherit'` reads its parent's paint.
    - Lengths in world units or `{ px }` screen pixels (`resolveScreenLength`).
    - Paint a draw command takes (`CommandPaint`): no `bounds` units, and no pattern but a texture.
    - Keys and blends: `paintKey`, `strokeKey`, `lerpPaint`, `paintPreviewCss`.
- **Stroke style.** Width, cap, join, miter limit, dash, alignment (center, inner, outer), per-vertex widths
  and colors, a nib, trim.
- **Markers.** Arrowheads and other terminators as stroke style (`markerStart`, `markerMid`, `markerEnd`).
    - Marker units, `size`, and `inset`: the line stops short of the head.
    - The marker registry (`registerMarker`, `BUILTIN_MARKERS`).
- **Color.** The color math in `paint`: `parseColor`, hex, OKLab and OKLCh, mixing, ramps, palettes, and
  contrast.
- **A stroke as geometry** (`stroke`). `tessellateStroke` (the ribbon), stroke metrics for non-uniform zoom,
  marker sites and heads, `strokeToPath` (the ink as a fillable path), `headParts` (the heads with paints of their
  own, which core's `strokePartsOfLocal` answers beside the line).
    - Trim as geometry: `trimmedPath`, and `clipRibbon` with `clipWindow` for a trim a shader clips.
    - `offsetPath` and `nearestStrokeEdge`.
- **Paint kinds** (`paint-kinds`). The registry that makes `Paint` open.
    - An entry: label, glyph, seed color, editor, stops, SVG output, and the renderer's draw slots.
    - `registerPaintKind`, lazily loaded kinds (`registerPaintKindLoader`), `asPaint`, `withPaintKind`.
    - The mesh gradient is a registered kind, loaded on first use, and not a member of `Paint`.
    - Why `Paint` stays a closed union.

### 2.3 Registries (`registry`)

Written up: [Registries](reference/02-foundations/03-registries.md).

- **A reflectable store.** `createReflectable`: keyed entries with a read-only `Reflection` (`get`, `has`,
  `entries`, `subscribe`, `getVersion`).
- **Extension registries.** `createExtensionRegistry`: same value is a no-op, a different value throws
  `ExtensionConflictError`, `replace` overrides, a `parent` is inherited.
- **Stacking and release.** Each registration returns its own release; overrides stack, newest live.
- **Shared pieces.** The emitter and value store, `deepEqual` and `sameList`, own-key reads, the `MIXED`
  sentinel, `after` (a timer that survives long and infinite delays), `createPart`, `createLatest`, and the
  shared text search (`matchQuery`).
- **The registry catalog.** Every registry in the kit with its key, scope, lifetime, and reflection (§15.3).

### 2.4 History (`history`)

Written up: [History](reference/02-foundations/04-history.md).

- **An op.** `apply(adapter)`, `invert()`, a `label`, and a `coalesceKey`.
- **A history.** `createHistory(adapter)`: `apply`, `undo`, `redo`, entries, a limit, and `observe`.
- **Coalescing.** Ops safe to merge with their predecessor within a time window.
- **Journals.** A scoped sub-history that keeps its own steps and lands as one entry (`beginJournal`,
  `commit`).
- **`createSwapOp`.** The op for replacing one whole value with another.
- **Branches.** With `branching`, a redo future kept when a push would drop it (`branches`, `switchBranch`).
- **Persisting history.** Serializing entries and rebuilding ops through op factories (§3.13).

### 2.5 Numbers with units (`quantity`)

Written up: [Numbers with units](reference/02-foundations/05-numbers-with-units.md).

- **A quantity.** A number, or a number with a tag: fractions, ratios, currency, durations, lengths.
- **Displays.** The same quantity as text, spoken text, HTML, and MathML; tones; infinity.
- **Kinds and units.** The built-in table and adding a kind.
    - Unit systems, the unit catalog (`registerUnit`), and unit expressions (`parseUnitExpr`).
    - Unit scopes: one system nested in another (`resolveScoped`, `scaleBar`).
- **Reading typed numbers.** `parseNumber`, `fieldLocale`, and when a readout's text next changes.
- **Ranges, vectors, and bands.** `presentRange`, `presentVector`, and the band list a tone ramp and a band
  editor share.
- **Stepping.** `snapToStep`, spin keys, and ranges with an endless end.

### 2.6 Storage (`storage`)

Written up: [Storage](reference/02-foundations/06-storage.md).

- **One adapter interface** over IndexedDB, localStorage, sessionStorage, the URL hash, and memory.
- **A record cache** that writes behind and hears other tabs.
- **Files.** Browser file download and pick.
- **Comparing stored values.** `sameStored` for a store that keeps JSON, `cloneEqual` for one that keeps
  structured clones.
- **The page's default.** `defaultStorage`: IndexedDB, or localStorage where it will not open.

### 2.7 Shared React pieces (`react`) { .react }

Written up: [Shared React pieces](reference/02-foundations/07-shared-react-pieces.md).

- **`useVisibleRaf`.** A frame loop that stops while its host is unseen, with `onResume` to rebase a clock.
- **Committed-value refs and content-stable identity.** Reading the latest value without re-subscribing.
- **Adopted stylesheets.** The stylesheet a component adopts into its root.
- **Refs and listeners.** `assignRef`, `useListenOn`, `useWindowEvent`, `useCanvasFocus`.
- **Watching the page.** Resize, an element moving, pixel density, media queries, the system color scheme,
  and reduced motion.

### 2.8 Selection as a value (`select`)

Written up: [Selection as a value](reference/02-foundations/08-selection-as-a-value.md).

- **Which ids a press selects.** Toggle, range, and anchor rules a surface configures; no React, no DOM.
- **Over a tree.** `holderOf` and `outermost`: a node is selected whenever something that holds it is.
- **Where it lives.** `SelectionStore`, which a `Scene` satisfies, and `createSelectionStore`.
- **Its users.** Lists and grids in the UI kit (§11.2) and the canvas's click rules (§3.16).

---

## 3. The scene

The document every canvas, action, and exporter reads. All of it is in core.

### 3.1 A scene

Written up: [A scene](reference/03-the-scene/01-a-scene.md).

- **`Scene<TData, TLayer, TPose>`.** Generic over node data, layer names, and pose shape.
- **Making one.** `createScene` (no React; also from `core/engine`) and `useScene` (a hook, which reads its
  options once); `systemLayers`, `initial`, `doc`, `composition`, `registry`, `ops`, `opRegistry`,
  `historyLimit`, `coalesceWindowMs`, `generateId`, `quantize`, `layoutFrame`, `getActiveJournal`.
    - `SceneOptions` and `UseSceneOptions`, which requires `composition` when the pose is not a rect pose.
- **A flat list is a scene.** `useScene({ items })` and `createScene({ items })`; `UseSceneTrivialOptions`,
  `DefaultLayer`.
- **Subscribing.** `subscribe`, `getVersion`, `getContentVersion`; `useScene({ …, subscribe: false })` for a
  host that drives poses from a frame loop.
- **Reading.** `nodes`, `roots`, `get`, `childrenOf`, `ancestorsOf`, `renderOrder`, `renderOrderNodes`,
  `renderOrderCompare`, `nodesOnLayer`; `AnyScene` and `AnyNode`.

### 3.2 Nodes

Written up: [Nodes](reference/03-the-scene/02-nodes.md).

- **A node.** `id`, `kind`, `layer`, `pose`, `data`, `parent`, `children`, and optional declarations
  (`SceneNode`, `MarkNode`, `GroupNode`); `AddNodeSpec` is what `add` takes.
- **Kinds.** `'mark'` draws itself and is hit by its ink; `'group'` draws only a box its data asks for
  (`background`, `border`) and is hit anywhere in its box by a point query. Having children is not a kind
  (`hasChildren`, `isLeaf`).
- **Ids.** `NodeId`, `asNodeId`, `mintId`, `generateId`, and `incarnation` (telling a restored node from its
  predecessor).
- **Data.** The app's own type; what the built-in painters read from it (`shape`, `path`, an image, `fill`,
  `stroke`, `label`). Core has no text painter (§6.10).
- **Flags.** `locked` and `hidden` (`setLocked`, `setHidden`, `isLocked`, `isHidden`), and `pickable`, stated
  at `add` only; `unlocked(fn)` for a write that must reach a locked node; `nodeGates` for reading them over
  a walk.
- **Declarations a node can carry.** `dependsOn`, `derivePose`, `derivePath`, `layout`, `clip`,
  `clipFromPose`, `copiesFromPose`, `consumesChildren`, `units`, `lod`, `page`, `pageRun` (each below).

### 3.3 The tree

Written up: [The tree](reference/03-the-scene/03-the-tree.md).

- **Parent and children.** `add` with a `parent` and `index`, `move`, `reorder`, `remove`, `removeMany`,
  `removalClosure`; `SceneMembershipError`.
    - The ops that edit the tree: `ops.insert`, `ops.delete`, `ops.reparent`, `ops.reorder`,
      `ops.moveToIndex`, `ops.setChildOrder`.
    - Order helpers: `locateChild`, `SiblingSlot`, `canBringForward`, `canSendBackward`, `inPaintOrder`,
      `slotAbove`.
- **Render order.** Layers bottom to top, then the tree depth-first; no child sits below its parent.
- **Groups.** `group` and `ungroup` are editing actions (`groupAction`, `ungroupAction`) that commit a batch
  of insert, reparent, pose, and delete ops.
    - Entering a group, or a node that consumes its children, to reach its members: `isEnterable`,
      `createEnteredGroup`, `<SceneCanvas enteredGroup>`, and editing's `group.enter` and `group.leave`.
- **Marks with children.** Parts of a mark (`pickable: false`), and nodes that consume their children
  (`booleanGroupFields`).
- **Drop rules.** The `canDropInto` and `canSwap` deps (`CanDropIntoDep`, `CanSwapDep`, `DropVerdict`,
  `DropRefusal`), the functions that apply them (`childVerdict`, `swappable`), and the defaults by kind: a
  group takes children and a mark does not.

### 3.4 Scene layers

Written up: [Scene layers](reference/03-the-scene/04-scene-layers.md).

- **A layer record.** `LayerRecord`: system layers named in the type (`systemLayers`), and user layers added
  at runtime (`addLayer`, `renameLayer`, `removeLayer`).
- **Order.** The stack is paint order (`moveLayer`, `nodesOnLayer`); a child sits on its parent's layer or
  above it, never below. `setLayer` retags a node and its descendants.
- **Hidden and locked.** `setLayerVisible` and `setLayerLocked`, and how they combine with a node's own flags
  (`nodeGates`, `isNodeHidden`, `isNodeLocked`).
- **Annotation layers.** A layer flagged `annotation`: its nodes draw and save, but export leaves them out and
  content picking passes through them (`isAnnotationLayer`, `annotationLayerIds`, `isAnnotationNode`).
- **Parallax on a layer.** A layer drawn through a derived view (`setLayerParallax`, `ParallaxOptions`; §4.8).
- **Not render layers.** A scene layer groups nodes; a render layer is a draw function in a slot (§4.5).

### 3.5 Poses and frames

Written up: [Poses and frames](reference/03-the-scene/05-poses-and-frames.md).

- **A pose.** A node's placement, its `pose` field; its shape is the app's (`TPose`, `RectPose` by default).
    - Shipped shapes: `RectPose`, `RotatedPose`, `Path`, `TextPose`, and kernel3d's `Pose3`.
- **Local and world.** A stored pose (`scene.get(id).pose`, `scene.setPose`) is relative to the nearest
  container above that defines a frame; world is composed.
    - World reads over a scene: `worldPoseOf`, `worldPoses`, and `scenePoseFrame` (a `PoseFrame`). An
      adapter's `getPose`, `setPose`, and `getWorldPose` are §3.18.
    - Folding by hand: `composeWorldPose`, `composeChildFrame`, `childFrameAt`, `rebaseLocalPose`,
      `frameAtOrAbove`; lists of specs with `localizeWorldPoses` and `worldPosesOf`.
- **Composition.** `scene.composition` (a `PoseComposition`: `compose`, `decompose`, a `closure`, and an
  optional `scroll`) says how a child's pose composes with its parent's.
    - `RIGID_POSE_COMPOSITION` (the default for every scene; a pose that is not a rect needs its own),
      `RECT_POSE_COMPOSITION` (translation only), `IDENTITY_POSE_COMPOSITION` (every pose is world), and
      kernel3d's `POSE3_COMPOSITION`.
- **Frames and envelopes.** A container's pose is a frame its children live in (`definesFrame`); a container
  whose pose derives from its children is an envelope (`isEnvelope`), and its children share the frame above.
- **Transforms on a pose.** `rotation` and `transform`; what rotating or resizing a frame does to its
  contents, and a singular frame (`frameInverts`, `decompose` answering `null`).

### 3.6 Pose descriptors

Written up: [Pose descriptors](reference/03-the-scene/06-pose-descriptors.md).

- **`PoseDescriptor<TPose>`.** Projects any pose onto the rect-driven machinery: `getBounds`, `remapBounds`,
  `fromBounds`, and optionally `translate` (with a `TranslateLead`), `lerp`, `axes`, the rotation trio
  (`getRotation`, `supportsRotation`, `withRotation`, `withTransform`), `forNode` (`poseDescriptorForNode`), and `forGesture`
  (`poseDescriptorForGesture`).
- **Shipped descriptors.** `RECT_POSE_DESCRIPTOR`, `pathPoseDescriptor`, `AUTO_POSE_DESCRIPTOR` (the default,
  which picks between the two per pose: `isPathLike`, `isRectPose`), and kernel3d's `createPoseDescriptor`.
- **Helpers over a descriptor.** `translatePoseViaDescriptor`, `framedBounds`, `visualBoundsViaDescriptor`,
  `remapRotatedLeaf`, `leadUnder`.
- **Where it is read.** `<SceneCanvas poseDescriptor>`, the `poseDescriptor` dep
  (`usePoseDescriptorDepSource`), and the `geometry` prop's `pickEvery` and `boundsOf`.

### 3.7 Derived nodes

Written up: [Derived nodes](reference/03-the-scene/07-derived-nodes.md).

- **`dependsOn`.** A node that follows others by id, or its own `'children'`; `setDependsOn` (method and op)
  and the removal cascade (`removalClosure`), which `'children'` does not trigger.
- **`derivePose` and `derivePath`.** Functions that answer the node's geometry from what it depends on
  (`DerivedDep`); reading it (`effectivePose`, `derivedPose`, `documentPose`, `resolveDerivedPath`); when it
  reruns (the memo, pushed invalidation, outside reads such as `noteFontRead`, cycles).
- **Followers.** Any node whose `dependsOn` names ids (`isFollower`); its home on a paged scene
  (`followerHome`, `rehomedFollowers`, `followerMoves`). Diagram edges and labels are followers built in
  `diagram` (§10.3).
- **Envelopes.** A group hugging its children (`unionOfChildren`, `isEnvelope`, `definesFrame`).
- **Boolean groups.** A mark deriving its path from its children (`booleanOfChildren`, `consumesChildren`,
  `booleanGroupFields`).
- **Paths in parts.** A derived path painted in parts (`DerivedPart`, `pathFromParts`).
- **Path effects.** A node deriving a path from a source it hides: tween, bend along, repeat along, text
  along, roughen, zigzag, pucker and bloat (`PATH_EFFECT`, `createPathEffectDerivations`,
  `withPathEffectsRegistry`, hidden sources). The node and its derivations are core's; the tools that make one
  are `path-tools`' (§6.9).
- **Function fields and saving.** Derivations are functions, so a saved scene names each by a registry key
  (`scene.registry`; §3.19).

### 3.8 What a container does for its children

Written up: [What a container does for its children](reference/03-the-scene/08-what-a-container-does-for-its-children.md).

- **Clipping.** Only when declared: `clipFromPose`, or `clip: 'outline'` (the painter's silhouette); `setClip`,
  `CLIP_NOTHING`, `ownClipOf`, `clipOutline`.
- **Copies.** `copiesFromPose` draws children again under transforms; symmetry is built on it (§6.13);
  `copiesWithin`, and the bounds copies carry (`sceneContentBounds`, `contentBoxes`, `carriedBounds`).
- **Units.** `units` (a `UnitScope`, `setUnits`) sets the units children are shown, typed, and snapped in;
  poses stay in the root's base units. `drawnAt` and true lengths; `sceneUnitScopes`, `sceneMagnification`,
  and the undeclared-magnification check (`undeclaredMagnifications`).
- **Level of detail.** `lod` thresholds (`setLod`) naming the painter's rungs (§4.12) or the built-ins
  `'full'`, `'box'`, and `'none'`; on any node, not only a container.
- **Scroll.** A container's scroll offset, held per editing session (`ScrollOffsets`, `scrolledFrames`); wheel
  scrolling (`containerScrollAction`, `scrollRange`).

### 3.9 Layout

Written up: [Layout](reference/03-the-scene/09-layout.md).

- **`LayoutStrategy<TPose>`.** A container's policy for arranging its children: `childPoses`,
  `getDropTargets`, `reflowPoses`, `commitDrop`, `snap`, and optional `fit`, `arrive`, `depart`,
  `contentExtent`, `releaseDrop`, `dropRegion`, `contains`, `acceptsDrop`, and others. On any node, not only a
  group (`scene.layoutOf`).
- **The layout pass.** Runs when a container's children, order, or size change, when a child's pose is
  written, and on `setLayout`; it records its writes in the same undo entry (`LayoutFrame`, `scene.onReflow`,
  `scene.setArrivalHandler`, `strategyView`). Reflow can animate (`ReflowTransition`, `useAnimatedReflow`).
- **Drops.** A drag over a container reflows siblings live and commits through the layout (`LayoutDrop`,
  `DropRegion`, `dropOpsFor`). A strategy refuses silently; refusing with a reason (`DropVerdict`) is the
  `canDropInto` dep's and `childVerdict`'s.
- **Strategies** (`guides`). `freeform`, `tileGrid`, `snapPoint`, `slots` (one strategy; its `arrangement`
  is `rowSlots`, `gridSlots`, or `ringSlots`), `pack`, `quadtree`, `sequenceLayout`;
  `createPerContainerStrategy`; the drop-target pickers.
- **Swapping.** `scene.setLayout` and the `setLayout` op, undoably; a layout named by registry key in a saved
  scene (`layoutKey`).

### 3.10 Pages

Written up: [Pages](reference/03-the-scene/10-pages.md).

- **Paged or continuous, read from structure.** No mode is stored: `isPaged` answers whether a root carries
  `pageRun`.
- **The page run and pages.** A root group laid out by `PAGE_RUN` (`pageRunLayout()`); each page a group whose
  pose is its rect, framing and clipping its content (`pageClip`). `PageRunInfo`, `PageInfo`, `Page`,
  `PlacedPage`, `PagesDoc`; `layoutPages` and `PageLayoutOptions`; `pageLayoutFault`, `pagesDocFault`.
- **Membership is the tree.** What is on a page is its child; a drag across pages reparents. `pageRunOf`,
  `pageIdOf`, `pageNodeOf`, `placedPage`, `pageMembers`, `contentRoots`; `insertParent`.
- **Page structure.** Drawn and in reach, but never selected, picked, deleted, copied, or grouped
  (`isPageStructure`, `withoutPageStructure`); takes children only as `childVerdict` admits them.
- **Followers and the pasteboard.** Where a node that spans pages lives (`followerHome`, `isFollower`);
  `keepOnPage`, `groupingSite`.
- **Page edits.** `createPageRun`, `pagesOf`, `placedPagesOf`, `setPages`, `addPage`, `removePage`,
  `movePage`, `resizePage`, `renamePage`, `replacePages`; `nextPageId`, `onePage`; a page's `meta`. Pages saved
  as a document value: `PAGES_DOC_KEY`, `adoptLegacyPages`.
- **Working with placed pages.** `pageAt`, `pageOfBounds`, `pageHolding`, `adjacentPage`, `pagesBounds`,
  `pageName`, `pageInView`, `fitViewToPage`, `createPagesLayer`, `addOnPages`, `placeOnPages`.

### 3.11 Document values

Written up: [Document values](reference/03-the-scene/11-document-values.md).

- **`doc`.** Keyed JSON values that belong to the document and are not nodes (a theme, the output grid,
  settings saved with a file): `SceneDoc`'s `get`, `set`, and `keys`, each `set` an undoable edit;
  `replaceDoc`; keys namespaced by owner (`OUTPUT_GRID_KEY`, `diagram:theme`).
- **Declared-field setters.** The plain fields a node declares, each written by a scene method as one undo
  step: `setUnits`, `setClip`, `setLod`, `setPage`, `setPageRun`; `statedFields` for copying them.

### 3.12 Changing a scene

Written up: [Changing a scene](reference/03-the-scene/12-changing-a-scene.md).

- **Direct mutators.** `add`, `remove`, `removeMany`, `update`, `setPose`, `setLayer`, `move`, `reorder`,
  `setHidden`, `setLocked`, `setDependsOn`, `setLayout`, `mintId`; each is recorded as a kit op (`kit:add`,
  `kit:setPose`, and the rest, each with its `revert:` inverse). `SceneMembershipError`.
- **Ops.** The invertible mutation actions produce (`@weasel-js/core/ops`): `ops.insert`, `ops.delete`,
  `ops.setPose`, `ops.setSelection`, `ops.reorder`, `ops.arrange`, `ops.setPath`, `ops.setText`, `ops.swap`,
  and the rest; `writtenBy`, `writesLocked`.
    - Applying: `applyBatch(ops, label, adapter)`, `commitOps`, `dispatchApplyBatch`, `applyOpsTo`. Without a
      label an adapter's `applyOps` records each op as a bare call; `untracked` is what records nothing.
    - Registered ops: an app's own op kinds (`registerOp`, `recordOp`, the `ops` scene option,
      `registeredOps`), and the reserved `kit:` and `revert:` prefixes.
- **Batches.** `scene.batch(label, fn, { coalesceKey })`: many writes, one undo entry; a key folds a run of
  batches into one.
- **Untracked writes.** `scene.untracked(fn)`: a change history never sees (streaming, animation).
- **Edit passes.** `addEditPass(pass, { order })`: hears what each live edit did (`SceneEditSummary`) and
  answers with ops that join the same undo entry; never run on undo, redo, or replay.
- **Arrival handlers.** `setArrivalHandler`: poses for what lands in a container, or a refusal
  (`SceneArrivalRefused`).
- **Quantizing.** A `QuantizeRule` that keeps poses and data on the output grid (`OUTPUT_GRID_KEY`,
  `outputGridOf`, `quantizedPreview`, `quantizedNodePose`, `quantizedShape`, `quantizeSize`).
- **Refused edits.** Writes to locked nodes, and what a refusal puts back.

### 3.13 History on a scene

Written up: [History on a scene](reference/03-the-scene/13-history-on-a-scene.md).

- **One history per document.** `scene.history`, `undo`, `redo`, `canUndo`, `canRedo`; `historyLimit` and
  `coalesceWindowMs`.
- **Entries.** `historyEntries`, `historyIndex`, `jumpToHistoryIndex`.
- **What an entry restores.** The document, and the selection of the session that made it
  (`sceneHistorySelection` for a second history over the scene).
- **Journals over a scene.** A mode's sub-history (`getActiveJournal`, `setActiveJournalAccessor`,
  `history.beginJournal`).
- **Saving history.** `scene.serializeHistory` and `scene.restoreHistory` (`SCENE_HISTORY_FORM`,
  `setHistoryAdapter`, `RestoredOpError`); op factories (`createOpRegistry`, `registerOpFactory`,
  `defaultOpRegistry`, core's `createHistory`); the document envelope (`encodeSceneDocument`,
  `decodeSceneDocument`, `pairHistory`, `restorePairedHistory`, `sceneFingerprint`).
- **Replaying another scene's edits.** `scene.replay(ops)` and `history.observe`.

### 3.14 The change feed

Written up: [The change feed](reference/03-the-scene/14-the-change-feed.md).

- **`changesSince(token)`.** `SceneTouches`: the ids touched, the containers whose children changed, and
  whether render order moved; `'unknown'` when the feed cannot name the change.
- **The touch journal.** A bounded record of what each kit op named, widened to descendants and dependents
  when a reader asks.
- **Pose reports.** `onPoseWrite`: what each change wrote and removed, and why (`PoseWrite`, `PoseRemoval`,
  `PoseWriteOrigin`); `onReflow` for a layout pass's writes.
- **The pose feed.** `createPoseFeed`: nodes added, removed, and changed as shown, for a host that mirrors the
  scene (`PoseFeed`, `FeedDelta`).
- **Its readers.** The visibility index, the pick index, cached scene layers, and the render worker (§4.12).

### 3.15 Overrides

Written up: [Overrides](reference/03-the-scene/15-overrides.md).

- **Document state and shown state.** A pose is undoable and saved; an override is the same value for a
  frame, read by rendering and hit-testing and never by history or `toJSON`.
- **`scene.overrides`.** Per-node `{ pose?, alpha?, path?, data? }` (`PoseOverride`, `PoseOverrides`); `set`,
  in-place mutation, `commit`; `read` for the folded result; `createPoseOverrides` for a table outside a scene.
- **Plies.** Several writers over one node: the topmost pose and path, alpha multiplied through, and each
  data function run on what lies under it; `has(id, entry)`, `clear(id, entry)`.
- **Holds.** A writer publishing whole frames (`hold()`, `set`, `show`, `others`, `drop`; `PoseHold`,
  `ShownOverride`); `publishPreviews`.
- **Shown data.** `nodeAsShown`, `nodesAsShown`, `shownLookup`, and a text edit's drafts.
- **Promoting to the document.** One `setPose` and a clear; the one step that belongs in undo.
- **Reading the document under overrides.** `documentOf(scene)`, `documentPose`, `documentDepOf`,
  `effectivePose`.

### 3.16 Selection

Written up: [Selection](reference/03-the-scene/16-selection.md).

- **A transient set of ids.** The scene's store (`getSelection`, `setSelection`, `selectable`), which keeps
  only the outermost of the ids written to it; `SelectionApi` over it (`current`, `get`, `set`, `add`,
  `remove`, `toggle`, `clear`, `applyClick`, `intentOf`).
- **Who owns it.** The scene's selection store, the canvas's `selection` prop (an api or `SelectionOptions`),
  the selection context around panels (`useSelectionContext`), and the adapter's `getSelection`.
- **Click policy.** `SelectionOptions`: modes (`'single'`, `'multiple'`), the `extend` and `range` keys,
  `order`, `initial`, and `lock`; `selectable={false}` on a canvas.
- **Factories.** `createSelection` and `useSelection` (editing), `viewerSelection` (a canvas nothing
  writes).
- **Operands.** The `operands` dep every editing action acts on (`OperandsDep`, `createOperandList`);
  pointing edits somewhere other than the selection.
- **Selection in history.** Recorded on entries and restored by undo.
- **What leaves a selection.** Removed, hidden, and locked nodes, page structure, and a node whose ancestor
  is selected.

### 3.17 Editing sessions

Written up: [Editing sessions](reference/03-the-scene/17-editing-sessions.md).

- **Document and session.** The document holds nodes, layers, values, and the one history; a session holds a
  selection, previews (`overrides`), and scroll.
- **The default session.** A scene is its document and its default session.
- **Opening another.** `createEditingSession`, `useEditingSession`, `isEditingSession`; an `EditingSession` is
  a scene wherever one is taken, and its `document` is the scene it edits.
- **Canvases hold sessions.** Two canvases on one session share selection and previews; on two, they do not.
- **History across sessions.** An edit records its session's selection; an undo restores into the session that
  stepped.
- **What every session hears.** Removed, hidden, and locked nodes leave every selection; `loadState` clears
  every session's previews and scroll.
- **Subscriptions.** What a session's subscribers hear.

### 3.18 The adapter

Written up: [The adapter](reference/03-the-scene/18-the-adapter.md).

- **What it is.** The object the interaction layer reads a scene through and writes it back through.
- **Slices.** `MoveAdapter`, `InsertAdapter`, `AreaSelectAdapter`, `LassoSelectAdapter`, `OrderedAdapter`,
  and `LayerEnumerableAdapter`; each reader asks for the narrow part it uses. Poses are local and array order
  is z-order, bottom first.
    - The clipboard an `InsertAdapter` makes and reads: `ClipboardSnapshot`, `PasteCtx`, `PasteOmission`.
- **Where one comes from.** `<SceneCanvas>` builds one (`SceneCanvasAdapter`); `sceneToAdapter(scene)` and
  `useSceneAdapter(scene)` for code outside a canvas.
- **Writing one by hand.** For a store the kit does not own; `applyOpsTo` and `dispatchApplyBatch`;
  `createWrittenPoseTarget` for animating it.
- **Deps, not adapters.** What an action needs beyond the scene comes through deps (§5.4).

### 3.19 Saving and loading

Written up: [Saving and loading](reference/03-the-scene/19-saving-and-loading.md).

- **Snapshots.** `scene.toJSON()` and `loadScene()` (`LoadSceneOptions`); `loadState` on a live scene;
  `specsFromSerialized`, `isSerializedScene`, `savedNodeKind`. `SavedScene`, `SerializedSceneV1`/`V2`.
- **The JSON shape.** Nodes, layers, document values, and stated fields (`statedFields`); what the shape check
  refuses (`SnapshotShapeError`, `SnapshotKeyError`; `unknownKeys`, `onSkip`).
- **Typed arrays and numbers.** The snapshot codec (`@weasel-js/core/json`): `encodeSnapshot`, `decodeSnapshot`,
  `stringifySnapshot`, `parseSnapshot`, `snapshotReplacer`.
- **The document envelope.** A scene and its history in one file: `encodeSceneDocument`,
  `decodeSceneDocument`, `pairHistory`, `restorePairedHistory`, `sceneFingerprint`, `SCENE_DOCUMENT_FORMAT`.
- **Function fields.** The `SceneRegistry` maps `derivePose`, `derivePath`, `clipFromPose`,
  `copiesFromPose`, and `layout` to string keys and back; the kit's own entries (`UNION_OF_CHILDREN`,
  `BOOLEAN_OF_CHILDREN`, `CLIP_NOTHING`, `PAGE_RUN`, `PAGE_CLIP`).
- **Versions.** Scene versions and their migration (`localizeWorldPoses` for version 1 and 2 saves, which held
  world poses); node upgrades for an app's own data (`SceneRegistry.upgrades`, `NodeUpgrade`). Pages saved as a
  document value are converted after loading, by the app (`adoptLegacyPages`, §3.10).
- **What is not saved.** Overrides, selection outside history, and anything a session owns.
- **Static scenes.** A `*.scene.json` file loaded as data.

### 3.20 Streaming

Written up: [Streaming](reference/03-the-scene/20-streaming.md).

- **`SceneSource`.** Answers the nodes of one cell of the world.
- **`streamScene` and `useSceneStream`.** Load around the view, nearest first, with a margin and a lead.
- **Adoption.** A streamed node a recorded edit touches belongs to the document from then on.

---

## 4. Drawing

How a scene becomes pixels. The renderer is its own package; everything that knows about a scene is core.

### 4.1 Draw commands

Written up: [Draw commands](reference/04-drawing/01-draw-commands.md).

- **`DrawCommand`.** What every painter and layer returns: a path, a group, text, a text layer, an image, a
  run of sprites (`SPRITE_STRIDE`, `frameRect`), a shader quad, or a baked tile.
    - A path carries a fill and a stroke; a group carries a transform, alpha, a clip, a color matrix
      (`composeColorMatrix`), compositing (`CompositeOp`, `isolate`), effects, and `retain`.
    - `pickId` on a group, for reading back what a pixel belongs to (`MAX_PICK_ID`); anything else takes an id
      by being wrapped in one.
- **Commands are data.** Caches key on object identity (a path's `Path`, a retained group's `children`, a text
  layer's `texts`), so a command is not changed once drawn; a cached tree is handed to the renderer again.
- **Building commands.** The text builders (`textCommand`, `textCommandFromRuns`, `textCommandFromPose`);
  markers (`markerDrawCommands`); drop shadows (`dropShadowCommand`).
- **Resolving paint against a box.** `commandPaint`, `commandStroke`, `commandFill`; `paintToLocalUnits`,
  `paintToBoundsUnits`, and `placedPaintThrough` to turn a placed paint by a matrix.
- **Culling and bounds.** `cullDrawCommands` drops what cannot reach a screen rectangle; `commandsBounds`,
  `boundsMissRect`.

### 4.2 The renderer (`renderer`)

Written up: [The renderer](reference/04-drawing/02-the-renderer.md).

- **`WeaselRenderer`.** Draw commands in, pixels out; no scene, no React. Its options (`flattenTolerance`,
  `imageMinification`, `retainBudget`, `bakeBudget`, `textOutlineMinScreenSize`), `setTarget` and
  `RenderTarget`, `readPixels`, `lastFrameStats`, `dispose`. What is module-level (the source registries) and
  what each renderer holds.
- **Backends.** WebGL 2 and WebGPU (`requestRendererDevice`, `renderer.backend`); a canvas's `backend` prop
  (`'auto'`, `'webgl2'`, `'webgpu'`), `CanvasBackendProvider`, and `canvasPaintsWith`. There is no 2D canvas
  path.
- **Batching.** Neighboring commands that can share a draw call are merged.
- **Reading ids.** `renderIds` and `renderIdsAsync`; `idMask`.
- **Patterns.** `createTilePattern`, `resolvePatternSpec`, and the built-in tiles (`renderer/patterns-builtin`).
- **Paint draw kinds.** `registerPaintDrawKind`, `registerPaintDrawKindLoader`, `warmPaintKinds`; the mesh
  gradient (`renderer/mesh`).
- **Shader programs.** `registerProgram` (GLSL, WGSL, or both), the source registry (`getProgramSource`), and
  each renderer's compiled programs (`warmPrograms`, `programsReady`, `ShaderCompileError`); what a WGSL
  program supplies and reads.
- **Textures.** `registerTexture`, `TextureHandle`, `unregisterTexture`, `getTexture`.
- **Effects.** `registerEffect`: full-screen passes a group names; `blur`, `vignette`, and `dilate` built in;
  `effectsReach`.
- **Context loss.** On a WebGL restore, custom programs are recompiled from the source registry; textures
  re-upload when next drawn; retained surfaces, effect buffers, and baked tiles are freed. A lost WebGPU device
  does not come back.
- **Testing a renderer.** The GL recorder (`renderer/testing/glRecorder`) and the upload tracker that reads it
  (`renderer/testing/vertexUploads`).

### 4.3 Canvases { .react }

Written up: [Canvases](reference/04-drawing/03-canvases.md).

- **`<SceneCanvas>`.** The component an app mounts: a scene, layers, features, tools, and a view.
    - A bare one renders its scene and nothing else; behavior comes from `features` (§5.14).
    - Sizing: `width` and `height`, filling the parent when left out (`SurfaceSizeProps`), and `onResize`;
      `viewBounds: 'content'` (`ContentViewBounds`); worker mode (`worker`, `workerTimeout`).
    - Its ref (`SceneCanvasApi`): `setView`, `getView`, `subscribeView`, `animateView`, `requestRedraw`,
      `getPaintedVersion`, `subscribeFrame`, `subscribeBeforePaint`, `clientToWorld`, `pickAt`, `readIds`,
      `registerLayer`, `ingest`, `addView`, `camera`, and the rest.
- **`<Canvas>`.** The internal element under it (not exported; `CanvasProps` is): the GPU surface, view state,
  layer composition, and hover delivery. It routes no gesture: `<SceneCanvas>` mounts the dispatcher on the
  same element.
- **`<SceneViewCanvas>`.** A read-only, pointer-inert second view of a scene with its own context.
- **`<CanvasView>`.** A view inside the main canvas, with its own camera over a rect (§4.8).
- **`<DrawCanvas>`.** Paints a draw-command list with no scene at all.
- **`WeaselProvider`.** The kit's providers in one component, for an app with chrome around its canvases
  (`isolate`, `icons`, `iconVariants`).
- **Sizing.** `useCanvasSize` (`CanvasSizeSnapshot`: `width`, `height`, `dpr`), CSS pixels and device pixels,
  DPR changes.

### 4.4 The paint loop

Written up: [The paint loop](reference/04-drawing/04-the-paint-loop.md).

- **Paint and render are separate.** The canvas paints from its own animation frame; `requestRedraw` marks it
  dirty, and many requests in a tick cost one paint. A committed render of `<SceneCanvas>` also marks it dirty.
- **Pixels lead the DOM.** A change to an uncontrolled view and a scene change both paint without a React
  render; a paint never reads an abandoned render's inputs.
    - Pinning DOM to the world: position from `subscribeView`.
    - Lockstep: `getPaintedVersion()` against the version about to render; `syncPaint`.
    - Never render scene-derived DOM inside `startTransition`.
- **Controlled and uncontrolled views.** A `view` prop makes every camera move a React render.
- **Hidden tabs and off-screen canvases.** Nothing paints while the document is hidden or the `<canvas>` is
  wholly outside the viewport; the dirty flag holds.
- **Redraw sources.** `redrawOn` (`RedrawSource`), `RenderLayer.subscribe`, and what else asks for a frame:
  late images and glyphs, paint kinds, shader sources, a restored context, DPR, and `<SceneCanvas>`'s own list
  (scene, overrides, scroll, held modifiers, the animator).
- **Frame hooks.** `beforePaint` and `afterPaint` on a contribution (`ContributionFrameCtx`);
  `subscribeBeforePaint`, `subscribeFrame` for reading the buffer, `subscribeResume`.
- **Frame loops of one's own.** `useVisibleRaf` (`@weasel-js/react`): phases, `onResume` and `onSuspend`.

### 4.5 Render layers and slots

Written up: [Render layers and slots](reference/04-drawing/05-render-layers-and-slots.md).

- **`RenderLayer`.** A named draw function, in world or screen space.
- **Slots.** The `layers` prop maps slot names to layers.
    - Standard slots in canonical order (`STANDARD_SLOTS`): `grid`, `cellHighlight`, `scene`,
      `selectionOverlay`. `<SceneCanvas>` anchors its own entries among them: `pathEditingOverlay` after the
      selection overlay, `dispatcherOverlay` beneath it, and the ghost and effect-source layers.
    - `scene` and `selectionOverlay` take a config (`SceneSlotConfig`), a pre-built `{ layer }`, or `null`;
      `grid` and `cellHighlight` take `{ layer }` or `null`.
    - Custom slots with `after` and `before` anchors; tools' `overlayPosition`; a preset's `layers`.
- **Command caching.** A layer's `deps` (`depsUnchanged`, `LayerCommandCache`), and what a stale `view` in a
  screen-space layer costs.
- **Hit-testing a layer.** `hitTest` returns a `LayerHit`; hits reach actions as affordance hits
  (`layerAffordance`, §5.15).
- **Layer groups and effects.** Several layers drawn into one group with effects (`blur`, `vignette`, or one
  registered).
- **Retained layers.** One layer's exact pixels kept under one transform (`LayerRetainPolicy`,
  `DEFAULT_LAYER_RETAIN`).
- **Gating and backgrounds.** `gateLayer`, background fill, layer visibility (`isLayerVisible`,
  `isLayerPainted`).
- **Preview and overlay layers.** The preview-ghost layer and the dispatcher overlay (§5.7).
- **Drawing layers without a canvas.** `drawLayers`, `drawOneLayer`, `createChildrenLayer`.

### 4.6 Painters

Written up: [Painters](reference/04-drawing/06-painters.md).

- **`drawOne`.** The scene slot's function: one node at its pose to draw commands, upright and opaque; the
  walk adds rotation and alpha. Its `NodePaintCtx` carries `pixelScale`, `scale`, `shapes`, `rung`, derived
  paths, inherited paint, and `PaintOverrides`.
- **The default painter.** `defaultDrawOne`: shapes, paths, images, derived paths (`kit:derived`), path poses
  (`kit:path-pose`), a group's own box (`GroupBoxData`, `paintsGroupBox`), the `data.label` overlay, the `'box'` and `'none'`
  rungs, and the rect fallback; `defaultPaintBounds`.
- **Node shapes.** A registry of painters claimed by predicate and priority (`registerNodeShape` with
  `priority` and `replace`, `nodeShapesOf(scene)`, `createNodeShapes`, `defaultNodeShapes`, a preset's
  `shapes`): high, then built-ins, then normal, then the fallbacks.
    - An entry (`NodeShapeEntry`): `paint`, `ink` (filled, outset, inset), the silhouette, `bounds` and
      `drawnBounds`, `outline`, `effectItems`, a `ladder` of rungs (its `sizeOf` is the size for level of
      detail), and the cache keys (`contentKeys`, `geometryGeneration`, `silhouetteKey`).
    - Lookups: `findNodeShape`, `findShapeSilhouette`, `findShapeInk`, `findShapeOverflow`, `findShapeBounds`,
      `findShapeDrawnBounds`, `shapeCoversPoint`.
    - Helpers for writing one: `nodeMemo` and `createNodeMemoScope`, `paintsPose`, `inkReach`, `strokedBounds`.
    - Painters a package registers: text (`TEXT_PAINTER`), measurements (`MEASURE_PAINTER`), diagram bodies
      and marks, constraint links, and labkit's marks and lenses.
- **Inherited paint.** A child's `'inherit'` fill or stroke (`InheritedPaint`, `inheritedPaintOf`,
  `withInheritedPaints`).
- **Painting without a canvas.** Registering painters for an export or a headless render.

### 4.7 The view

Written up: [The view](reference/04-drawing/07-the-view.md).

- **The viewport.** The part of the world a canvas shows. `viewport` names the core directory that owns it,
  the `<SceneCanvas viewport>` navigation options, and the `viewport.*` actions.
- **`View`.** The viewport's state: the world point at the canvas's top-left and pixels per world unit on each
  axis.
- **Converting.** `clientToWorld`, `viewToMat3`, `viewportWorldRect`, `sceneNodeClientRect`.
- **Per-axis zoom.** Scale as `{ x, y }`.
- **Limits.** Zoom bounds, `clampView`.
- **Fitting.** `fitViewToBounds`, `useFitOnce`, `homeView`, `fitViewToPage`.
- **Zooming about a point.** `zoomAt`.
- **Navigation.** What `presets.view` turns on: wheel pan and zoom, pinch, touch zoom, the zoom keys, edge
  pan, middle-drag pan, the hand tool on Space; the `viewport` prop configures it.
- **Inertia.** Velocity tracking and decay.
- **Animating the camera.** `useViewAnimation`, `animateView`, `interpolateView` (§8.5).
- **DOM over the canvas.** `useNodeOverlayFrame`: an element that follows a node.
- **Screen slop.** Screen-pixel tolerances converted against the live view.

### 4.8 Views within a canvas, and parallax

Written up: [Views within a canvas, and parallax](reference/04-drawing/08-views-within-a-canvas-and-parallax.md).

- **`<CanvasView>` and viewport layers.** `createViewportLayer`: an inset drawn inside the main buffer.
  `CanvasViewProps` (`parent`, `follows`, `paint`, `deps`, `cameraRef`), camera-held and aim-held views; on
  the surface, `addView`, `viewAt`, `aimOf`, and `setAim`.
- **Routing input to views.** `createViewResolver`: which view a canvas point belongs to (`ViewTarget`,
  `ResolvableView`, `viewContains`).
- **`view` and `rootView`.** Inside a view, the `view` dep answers that view's camera; `rootView` is the
  camera it steers.
- **Bindings scoped to a view.** `views: [id]` on a binding (`@weasel-js/routing`) outranks the scope tier
  (§5.6).
- **Aims.** What a view looks at, 2D or 3D (`ViewAim`, `rectAim`, `aimRectOf`, `viewForAim`, `aimSpace2d`,
  `AimSource`).
- **View markers.** A draggable outline of one view's aim in another (`<ViewMarker>`,
  `createViewMarkerContribution`, `createViewMarkerLayer`, `VIEW_MARKER_DRAG`).
- **Parallax.** Planes drawn through derived views.
    - In core: `deriveParallaxView` and `planeMap` (`pan`, `zoom`, `anchor`, and the identity rule), and the
      plane maps `toPlane`, `fromPlane`, `rectToPlane`, `planeToPlane`, `planeMatrix`.
    - Paint planes (`createParallaxLayer`, `@weasel-js/parallax`) and scene-layer planes (`parallax` on a
      layer), which stay clickable and editable (`inPlane`).
    - A live plane (`createParallaxPlane`), and tiled layers that repeat across a period
      (`createTiledLayer`, `tileRange`).
- **The minimap** (`minimap`). `createMinimapContribution` inside the canvas, `<MinimapCanvas>` beside it, its
  actions, and a linked crosshair between surfaces (`createLinkedCursorContribution`).

### 4.9 Images, shaders, and effects on nodes

Written up: [Images, shaders, and effects on nodes](reference/04-drawing/09-images-shaders-and-effects-on-nodes.md).

- **Images.** Image nodes (`ImageNodeData`: `previous`, a fractional `source`, `flipX`, `flipY`), the image
  cache and its budget (`setImageCacheBudget`, `holdImageBitmaps`, `releaseImage`, `retryImage`), `bitmapSrc`
  for pixels made in code, vector sources rasterized again at their drawn size, and late loading and the
  repaint it triggers (`subscribeImageReady`, `imageLoadsSettled`).
- **Sprites.** Runs of sprites for many like marks (`frameRect`, `SPRITE_STRIDE`).
- **Shader commands.** A `kind: 'shader'` command, returned by a painter or a render layer, with uniforms and
  textures; there is no shader node kind.
- **Color matrices and group effects.** Per-group color transforms (`composeColorMatrix`,
  `applyColorMatrix`), the built-in effects `blur`, `vignette`, and `dilate` (renderer only), registered
  effects, and how far they reach (`effectsReach`).
- **Vertex colors.** Per-vertex color on a path or a stroke, and animating it through `PaintOverrides` (§8.5).
- **Dithering** (`dither`). Threshold and Bayer as a live effect on the screen grid or an output device's
  dot grid (`deviceGrid`, §9.6), protect masks, and error diffusion on the CPU (`ditherPixels`).

### 4.10 Rendering off screen

Written up: [Rendering off screen](reference/04-drawing/10-rendering-off-screen.md).

- **`renderSceneToPixels`.** A scene region to straight RGBA, with a scale, a background, and a camera.
    - `warmRender` loads what a synchronous render would draw as nothing; `rasterToPng` encodes the result.
    - `createRasterSession` keeps one renderer across many renders (`render`, `renderIds`, `renderPlan`,
      `renderCommands`, and `bufferSize` for the largest of them); `planPixelRender` is the planning half.
- **`buildSceneViewCommands`.** A scene to draw commands with no canvas.
- **`renderSceneToCanvas`.** One frame into a canvas element the caller owns (`releaseCanvasRenderer`).
- **Node rendering** (`headless`). `createNodeRasterHost`: the same renderer in a headless Chromium page,
  whose page script calls `serveHeadlessPage` (`headless/page`).
- **Determinism.** No level-of-detail state, no hysteresis, and painters the caller registers.

### 4.11 Devices

Written up: [Devices](reference/04-drawing/11-devices.md).

- **Device profile.** `DeviceProfile` (`coarsePointer`, `canHover`, `dpr`, `targetScale`),
  `resolveDeviceProfile`, `DEFAULT_DEVICE_PROFILE`, and reading it: `useDeviceProfile`,
  `DeviceProfileProvider`, and `<SceneCanvas device>`.
- **Target sizes.** Base sizes in screen pixels (`HANDLE_BASE_PX`, `ANCHOR_HIT_BASE_PX`,
  `ROTATION_HANDLE_BASE_PX`), scaled by `targetScale` (`COARSE_TARGET_SCALE`), and the kit settings that
  replace them (`coreKitSettingsSchema`'s `targets.handlePx`, `targets.snapPx`, `targets.anchorClickPx`,
  and each package's own).
- **Stylus.** `getStylusData`, `pressureToWidth`, `forEachCoalesced`, and `usePointerStylus`: pressure and
  tilt.
- **Pixel ratio.** `watchDevicePixelRatio`, DPR-correct buffers, and `{ px }` lengths.

### 4.12 Large scenes

Written up: [Large scenes](reference/04-drawing/12-large-scenes.md).

- **Reach trees.** `createReachTree` over a `ReachSource`: two boxes per node (its own, and its reach), wide
  containers kept in a BVH, a tree per zoom octave, queried by region or ray (`ReachQuery`).
    - The visibility index, updated from the change feed so a culled frame costs what is on screen; the
      culled scene walk reads it.
    - Its other instances: the pick index, kernel3d's picking, and tile damage, each over its own boxes.
- **Level of detail.** A painter's ladder of rungs, the built-in `full`, `box`, and `none`, a node's own
  thresholds, `collapseBelowPx` for groups, hysteresis, and per-view `LodState` (`createLodWalk`,
  `LodOptions`, `scene.setLod`). What is drawn is what is hit.
- **Tiled layers** (`tiles`). A layer kept as a tile pyramid (`TilePyramid`).
    - `TileOptions` (`tilePx`, `maxLevel`, `floorTiles`, `fadeMs`), a view's choice; a canvas's shared
      budget (`TileBudgetOptions`, `DEFAULT_TILE_BUDGET`, `createTileHost`).
    - The pyramid with no GPU in it: schemes, a cache bounded by count and bytes, a pinned floor, a budgeted
      bake order, stand-ins, and fades; the renderer's side (`RendererTiles`, `TileBake`, `RETAIN_TILE`).
    - Baking in parts, and staling tiles by damage from edits (`TileDamage`).
- **Streaming.** Loading cells around the view (§3.20) through `TileStream`, from the same package.
- **The render worker.** Painting a scene from a worker (`startSceneRenderWorker`, `serveSceneRender`,
  `<SceneCanvas worker>`): the scene mirror and diff, frame sync, worker animations (`WorkerAnimator`), and
  health (`RenderWorkerStatus`, restart).
- **Measured costs.** Where each of these is benchmarked (`tests/perf/README.md`, `docs/PERF.md`).

### 4.13 The debug overlay

Written up: [The debug overlay](reference/04-drawing/13-the-debug-overlay.md).

- **`createDebugOverlayLayer`.** A screen-space layer drawing what a sink recorded: hit regions, handles,
  bounds, origins, snap candidates, ids, the last viewport change, and the frame and layers panels
  (`buildDebugOverlayCommands`).
- **Debug flags.** `DebugFlags` on `<Canvas debug>`, `parseDebugFlags` for `?debug=`, and `DEBUG_FEATURES`.
- **The sink.** `createDebugSink`, `DebugSink` and `CanvasDebugSink`, the `debug` dep, and `getDebug`.
- **A still.** `renderDebugSnapshot`: the canvas and its overlay in one raster.
- **Theming.** `DebugTheme` and `DebugStrokes`, with their defaults.
- **Console tracing.** `dlog`, `dwarn`, and `isDebugEnabled`, switched by `localStorage`.

---

## 5. Input

How a press becomes a change. Gestures are described in `gestures`, routed in `routing`, and given a scene
to act on in core.

### 5.1 Gestures

Written up: [Gestures](reference/05-input/01-gestures.md).

- **A gesture is a form of input.** It says how input arrives and nothing about what happens next.
- **Kinds.** Click, double click, pointer down, drag (by button), long-press, hover (moving or held, and
  hover leave), wheel, pinch, multi-touch and multi-touch tap, key (down, up, held), context menu, drop,
  paste, and carry.
- **Spatial drags.** `useDragRect` and `useDragRadial` over `useDragGesture`, in core: drags that emit a
  shape. Lasso is an action on a plain drag, not a gesture.
- **`GestureSpec`.** A gesture a binding listens for: its kind, modifiers, target, and phase.
    - Modifiers, `mod` (Cmd or Ctrl by platform, `isApplePlatform`, `modHeld`), `ANY_MODS`, and the rule
      that no `mods` means unmodified only.
    - Targets: `empty`, `selected-body`, `unselected-body`, `kind:<k>` (optionally `:selected`),
      `affordance:<k>` (a layer is `affordance:layer:<id>`), and `{ kindOf }` predicates (`parseTargetSpec`).
    - Phases: `initial` and `engaged`; `BETWEEN_GESTURES` is the atom list keys use between gestures.
    - Key sugar: `key`, `held`, `unbound`, `bindingSpec`.
- **Routes.** The same description as a string (`[initial] click => empty +shift`): `parseRoute`,
  `formatRoute`, `routeToSpec`, `describeRoute`, `GESTURE_DESCRIPTORS`; the key-route grammar
  (`parseKeyRoute`, `formatKeyRoute`); the route registry (`routesForSpec`, `buildRouteRegistry`).
- **Press helpers.** `pressButtonOf`, `isPrimaryPress`, `isContextPress`, `stylusOf`.
- **Browser-reserved chords.** Keys the page never sees (`BROWSER_RESERVED_CHORDS`,
  `browserReservedChord`).

### 5.2 Recognizing and matching

Written up: [Recognizing and matching](reference/05-input/02-recognizing-and-matching.md).

- **`InputEvent`.** One normalized input, keyed by kind; a press dispatched twice, as `'press'` and as the
  drag copy past the threshold.
- **The pointer recognizer.** `createPointerRecognizer`: samples in, events out (`RecognizerSink`,
  `RecognizerClock`); drag and tap thresholds (`gestureKitSettingsSchema`), double-click timing, long-press,
  multi-touch; no DOM.
- **Matching.** `matchSpec` and its parts (`matchKeyEvent`, `parseTargetSpec`, `PhaseContext`); `specificity`
  to rank several matches.
- **Long-press feedback.** `createLongPressStore`, `pressRingAt`, `pressRingWaitAt`.
- **Pointer sessions.** `openPointerSession`: capture, which events belong to the pointer, yielding to a session
  inside a surface, lost releases, and teardown under a drag; `swallowNextClick`.
- **Key state.** `useKeyState` and `createKeyState` for polling held keys; `useKeyModifiers`; `useHeldModifiers`.
- **Leaving controls alone.** `isEditableTarget`, `focusedControlOwnsKey`, `isInControlWithin`,
  `activatesFocusedControl`, `textOwnsChord`.
- **Reading drops and pastes.** `itemsFromDataTransfer`, `itemsFromClipboardData`, `itemsFromFiles`.

### 5.3 Actions

Written up: [Actions](reference/05-input/03-actions.md).

- **An action is a unit of user intent.** A static descriptor in a registry; not a hook.
- **The descriptor.** `id`, `label`, `group`, `tags`, `requires`, `eligible`, `enabled`, `active`,
  `defaultBinding`, `params`, `variants`, `settings`, `modifierRoles`, `cursor` and `activeCursor`, `preview`,
  and an `invoker`; `scope: 'hotkey'`.
- **Timing.** `immediate` (`run(deps, params)`) and `ongoing` (`start` returns a handle, §5.7).
- **`InvocationCtx`.** World and screen points, modifiers, the drag's affordance, deps, and params (filled by
  `begin`; a gesture's arrive in `start`'s options).
- **Triggering.** `registry.trigger(id, params)` runs an immediate action through the same gates a gesture
  meets (`eligible`, `enabled`), with no ranking; an ongoing one goes through `begin`.
- **The actions registry.** `ActionsProvider`, `useAction`; registrants stack per id and scope; `list`,
  `subscribe`, `mute`, `tune`, `paramsOf`, `preview`, `unregister`.
- **Defining one.** `defineAction`, `validateActionId`, `dynamicActionId`; groups are a `group` field and the
  `/groups` name tables.
- **Commands and menus.** `useCommand`, `actionItems`, `actionsTagged`, `actionShortcuts`.
- **Params.** An action's tunable values as a prefs group (§12.4, `ActionParamSchema`, `tuneAction`);
  rerunning the last operation (`LastOperationStore`, `useLastOperation`).
- **Refusals.** A keystroke whose command's `enabled` declined, with its reason (`subscribeRefusals`,
  `ActionDisabledReason`).
- **Notices.** The `notices` dep an action reports to after it has run (`useNotices`).
- **Passing.** Returning `'pass'` so the next candidate takes the input.
- **Standard actions.** `useStandardActions`, `ENGINE_STANDARD_ACTIONS`, `KIT_STANDARD_ACTIONS`: the kit's
  table of ids and default bindings.
- **Undo and redo are actions.** As are tool activation and held tools (§5.9).

### 5.4 Deps (dependencies)

Written up: [Deps (dependencies)](reference/05-input/04-deps-dependencies.md).

- **A dep is live state an action asks for by name.** `requires: ['scene', 'selection', 'history']`; in dev
  builds, reading one not listed warns and throws (`createActionDeps`).
- **`DepSchema`.** The typed table of names, extended by declaration merging on `@weasel-js/routing`.
- **Dep sources.** `useDepSource(name, thunk)`, read at dispatch time; `DepRegistryProvider`,
  `createDepRegistry`, and ranked registries (`DepRank`, `rankedDepRegistry`, `DepRegisterOptions.rank`): a
  canvas's own sources at 0, presets' at 1, children's at 2; a source can defer to the one `below` it.
- **What a canvas publishes.** `scene`, `selection`, `operands`, `history`, `view`, `rootView`, `pointer`,
  `activeTool`, `snap`, `layout`, `editAnchors`, `kitSettings`, `chromeRules`, and many more
  (`useStandardDeps`); `keymaps`, `dispatchTrace`, and `ruleCtx` come from the dispatcher it mounts.
- **What presets and packages publish.** editing's `insert`, `insertLive`, `areaSelect`, and `lassoSelect`;
  text-tools' `textEdit`; and others (`booleansAdapter`, `activePaints`, `camera3d`, `recording`).
- **What a host supplies.** `applyOps`, an optional commit hook nothing in the kit sources.
- **Overriding a dep.** How an app changes what a tool creates or what edits act on without touching the tool
  (`<SceneCanvas insertNodeFactories>`, a higher-ranked source).
- **A contribution's deps.** Installed while it is (§5.13); two providing one dep throw.

### 5.5 Bindings

Written up: [Bindings](reference/05-input/05-bindings.md).

- **A binding.** A `GestureBinding` (`{ spec, actionId, opts? }`, `BindingOf`, `bindAction`); an action's
  `defaultBinding` entries are `BoundGesture`s, a spec or `{ spec, opts }` with no action id.
- **Options.** An id (`<owner>.<role>`, `bindingId`), `params` (plain or thunked, so mid-gesture changes are
  read; `resolveParams`), behaviors, `views`, `yields`, `over`, `inFields`, `roles`, and
  `dragThresholdPx`. The target predicate is the spec's (`kindOf`), and "context" in the ranking is the
  action's `eligible` rule.
- **Where bindings come from.** An action's `defaultBinding`, a tool, a contribution, a keymap
  (`BindingSource`, `ScopedBinding`, `scopeBindings`).
- **Rebinding.** The `actions` prop replaces, adds, or mutes (`null`) whole actions; `bindingOverrides`
  rebinds one binding by id (`BindingOverrides`, `unbound`); a tuning's `bindings` adds keys beside an
  action's own; modifier roles (`roleMods`).
- **Collisions.** Finding two bindings that answer one input (`findConflicts`, `findScopedConflicts`,
  `reportRouteConflicts`, `Conflict.shadows`).

### 5.6 The dispatcher

Written up: [The dispatcher](reference/05-input/06-the-dispatcher.md).

- **One input, one action.** `useGestureDispatcher` turns DOM events into `InputEvent`s (pointer input
  through the recognizer, §5.2); the pure `Dispatcher` matches, filters, ranks, and walks.
- **The pipeline.** Match every live binding, drop by claim and eligibility, rank, then walk the list asking
  `enabled()` until one takes it; each variant (an action with its params) is tried once.
- **Precedence.** Named view, then scope tier (hotkey, active, ambient), then specificity, then context, then
  order: held entries first (newest hold first), then the rest, then every action's own `defaultBinding`.
- **Claims.** A claim with `strength: 'exclusive'` bars the bindings of its `claimedKinds` whose target does
  not consult it (§5.15); `'shared'`, the default, bars nothing; keys, drops, pastes, multi-touch, and
  middle or right presses are never barred.
- **Prediction.** `resolveOnly`, `resolveAll` (`evaluateShadowed`), and `explain` replay the walk without
  invoking anything.
- **`DispatchRecord` and the trace.** Every candidate with its verdict (`WalkStep`, `PlacedBy`,
  `DroppedCandidate`), kept in a ring of 200 in dev builds or while something watches it
  (`createDispatchTrace`, §14.2).
- **In flight.** `inFlight`, `cancelAll` (`keepUi`), `subscribe`, `beginUiOngoing` for a control's own drag,
  and the gesture-id scheme.
- **Not canvas-only.** The dispatcher mounts on any element inside an `ActiveToolContextProvider` and a
  `DepRegistryProvider`: labkit overlays, UI controls, sweeps; `usePageActions`.
- **Channels.** Pointer, hover, wheel, pinch, context menu, keyboard, ingest, and carry
  (`DispatcherChannels`), and the options that shape them (`hears`, `controls`, `presses`, `yieldKeys`,
  `wheelFirst`).

### 5.7 Ongoing actions

Written up: [Ongoing actions](reference/05-input/07-ongoing-actions.md).

- **The handle.** `start(ctx)` returns an `OngoingHandle`; the dispatcher pumps `onMove` (and `onWheel`) and
  closes it once with `onEnd(ctx, 'commit' | 'cancel')`; `autoPan`, `cursor()`, `subscribe`, `replay`,
  `params()`; the invoker's `dragThresholdPx`.
- **Previews.** `previewIds`, `previewPose`, `previewData`, `previewAdds`, `previewHidesSource`, `previewOpaqueIds`: the
  ghost layer, and `publishPreviews` into overrides so everything that derives from a dragged node follows
  it (`GesturePreviewSource`, `resolvePreviews`); `holdPreview`.
- **Overlays.** `overlay()`: chrome that displaces nothing (`OngoingOverlay`: marquee, lasso, polyline,
  brush, insert preview, reason).
- **One commit.** A drag shows through overrides and writes the document once, as one undo entry.
- **Cancel.** Escape during a pointer drag (the pointer session aborts it), `dispatch.cancelAll` for handles
  no pointer holds (`cancelAllAction`, `keepUi`), lost capture, and what a canceled gesture restores.
- **Hand-off.** A handle returning `'pass'` from `onMove` (pointer drags from a press only); the empty-handle
  pattern at `start`.
- **UI-driven actions.** `useOngoingAction` and `beginUiOngoing`: a control's own drag as an ongoing action.
- **`kind` and chrome rules.** How chrome asks what is in flight (`getActiveAction`, the `gesturing` and
  `actionIs` selectors).

### 5.8 Behaviors

Written up: [Behaviors](reference/05-input/08-behaviors.md).

- **`ActionBehavior`.** A composable extension to an ongoing action: `onStart`, `onMove`, `onEnd`,
  `onCancel`, `onSettled`; array order; a per-gesture `scratch` (`scratchKey`, `getScratch`, `setScratch`,
  `deleteScratch`).
    - What a hook sees and returns: `GestureContext` (`ctx.snap` is a container slot a behavior announces;
      `ctx.refresh`), `BehaviorResult` (`transform`, `poses`, `opaque`, `snap`, `overlays`, `cursor`), and
      `BehaviorEnd` with `answered`.
- **Typed per action.** `MoveBehavior` (with `MoveEnd`'s `translateOps` and `pointer`), `BoundsConstraint`,
  `RotateBehavior`, `InsertBehavior`, `LassoSelectBehavior`, `CloneBehavior` (with `CloneEnd.copyOps`).
    - How each arrives: from the binding's `opts.behaviors`, except resize, which reads its constraints from
      the `resizePolicy` dep (`useResizePolicyDepSource`); `FeaturePreset.moveBehaviors` and
      `resizeBehaviors`.
- **Built in.** `clampMove`, `snapToContainer`, `snapBackOrDelete`, `swapOnDrop`, `clampMinSize`,
  `selectFromLasso` (editing), and `momentum` (core).
    - The move action appends its own after the binding's: swap, layout drop, page drop, and
      reparent-on-drop (`swapOnDrop: 'dwell'`, `reparentOnDrop` params).
- **Running them.** `RunLifecycleOptions` and the helpers an action runs its behaviors with:
  `runBehaviorStart`, `reduceBehaviorEnd`, `runBehaviorEnd`, `runBehaviorCancel`, `runBehaviorSettled`, `readRunLifecycle`,
  `commitRunOps`, `closeRun`, `runLifecycleParams`.
- **Transient commits.** `defaultTransient`: move, resize, and rotate honor it for the whole commit, insert
  only for a commit a behavior's ops make; the lasso is always transient and a clone never.
- **Snapping is not a behavior.** It runs before behaviors, through the `snap` dep (§5.18).

### 5.9 Keys

Written up: [Keys](reference/05-input/09-keys.md).

- **Keys are bindings.** A `key` or `keyHeld` spec on an action's `defaultBinding` (`heldKeySpec`); the key-only
  binding options `over` and `inFields`.
- **Tool keys.** `tool.activate` (one parametric action, an entry per tool) and `tool.offhand` (held keys);
  a tool's `keybinding` and `hotkey`.
- **Who gets a key.** The canvas last pressed or scrolled in; `claimKeys`; modal dialogs.
- **Command keys with no canvas.** An app-wide dispatcher (`useEditorKeys`, §13.1).
- **Showing shortcuts.** Reading bindings from the registry for palettes, menus, and shortcut sheets
  (`actionShortcuts`, `toolShortcutsOf`, `describeShortcuts`, `<ShortcutSheet>`).

### 5.10 Input scopes

Written up: [Input scopes](reference/05-input/10-input-scopes.md).

- **Scope.** Every canvas's own actions registry and dep registry (`<InputScope>`, `InputScopeProps`), and its
  own active tool unless it joins a yoke.
    - The tree underneath: `ScopeNode`, `ScopeTree`, `ActionsNode`, `DepNode`, `ToolNode`; `actionScopeOf`
      and `ActionScope`; the registry's `activate`, `isActive`, `holdsKeys`, `dropKeys`, `outer`, and
      `reflection`; the `descends` flag.
- **Yoke.** What canvases share on purpose: the tool, the gesture in flight, and yoke-wide actions (`useYoke`,
  `<Yoke>`, `YokeProps`). History is shared only by canvases showing one scene. An empty yoke is skipped.
- **Root.** App-wide actions and deps: `ActionsProvider`, `DepRegistryProvider`, `ActiveToolContextProvider`,
  and their `…IfRoot` forms; `WeaselProvider` and its `isolate`. The last-operation keeper is one per tree, at
  its root.
- **Lookups.** A scope answers from itself, then its yoke, then the root; the root answers from the active
  scope. A canvas nested in another's children registers at rank 2.

### 5.11 Keymaps

Written up: [Keymaps](reference/05-input/11-keymaps.md).

- **A keymap.** An entry whose bindings are live only while it is open; reached through a leader key
  (`keymapLeaderId`, `keymapLeaderBindingId`).
- **Tap and hold.** A tapped leader opens it for the next input; a held one keeps it open. Triggered with
  `{ hold: true }`, the leader holds it open (`KEYMAP_HOLD`) until Escape.
- **The stack.** `KeymapStack`, one per surface; only the innermost is live. `OpenKeymap`, `KeymapVerdict`, and
  the stack's `batch`, `verdict`, `holdOpened`, and `release`; `useOpenKeymap` reads it from React.
- **Unbound input.** `'modal'` swallows a key; `'cascade'` closes the tapped levels above the innermost held one
  and routes on. The `gestures.keymapUnbound` kit setting (`DEFAULT_KEYMAP_UNBOUND`) is the default.
- **Building one.** `createKeymapContribution` and `KeymapDef`; `KeymapHint` in the UI kit (`@weasel-js/ui`).
- **Describing one.** `describeKeymap`, `describeGesture`, `keymapShortcuts`, `keymapActionShortcuts`,
  `KeymapDescription`, `KeymapRow`.
- **Capturing a binding.** `captureKey`, `captureGesture`, `CapturedSpec`, `CaptureKind`, `CaptureThresholds`.

### 5.12 Tools

Written up: [Tools](reference/05-input/12-tools.md).

- **A tool is a declarative shell.** A list of bindings live while it holds the active slot or its hotkey is
  held; it handles nothing itself.
- **`ToolDef`.** `id`, `bindings`, `actions` (actions the tool owns), `keybinding`, `hotkey`, `capabilities`,
  `cursor`, `presentation`, `hides`, `menus`, `overlay`, `onActivate` and `onDeactivate`, `hookName`, and
  options. `defineTool` builds the tool's eligibility from `capabilities` and `hotkey`.
    - `isTool`, `AnyTool`, `ToolSlot`.
- **The active tool.** `useTools` (`ToolsApi.routed`, `alwaysOn`), the active-tool context, a canvas with no
  active tool, Escape's return target (`returnToModeDefault`, `modeDefaultToReturnTo`); `ToolsScope`,
  `usePublishTools`, `useScopedTools`; `toolGaps`.
- **Reference tools.** The hand tool (one binding; `createDragPanContribution`,
  `createMiddleDragPanContribution`), the rect tool (creates nodes through `insert`), the polygon tool
  (thunked params and owned actions); `THROUGH_CHROME`.
- **Mounting tools.** `<SceneCanvas tools>`, `defaultTools`, tools a preset offers by id
  (`selectToolsOfferedPreset`, `shapeToolsOfferedPreset`, `selectToolsPreset`, `shapeToolsPreset`), and tools
  outside a canvas.
- **Tool sets.** `ToolSet`s naming tools for a palette (`SHAPE_TOOLS`, `RESHAPE_TOOLS`, `WARP_TOOLS`,
  `PATH_EDIT_TOOLS`, `DRAW_TOOLS`, `SLICE_TOOLS`, `PATH_TOOLS_TOOLS`; `KIT_TOOL_GROUPS`, `KIT_TOOLS`,
  `TOOL_GROUP_ORDER`), `withoutTools`, `toolStacksOf`; and the hooks that build the tools themselves
  (`usePathToolsTools`, `usePathEditTools`).
- **Tool options.** `ToolOptionsSpec`, per-tool values, shared keys (§6.15), and `toolOptions` on the canvas;
  `toolOptionSteps`, `TOOL_GROUP`, `createWheelSteps`, `toolOptionsPrefs`, `prefsToolOptionValues`.
- **Reflection.** Reading a tool's routes back as data for an inspector.

### 5.13 Contributions

Written up: [Contributions](reference/05-input/13-contributions.md).

- **A contribution.** A registry entry: an `id`, its `eligibility`, and what it contributes. Every role is
  optional.
    - Roles: `bindings`, `actions`, `deps`, `menus`, `watch`, an `overlay` (`overlayPosition`), `presentation`,
      and `def`. `ContributionRouting`, `ContributionChrome`, `ContributionDeps`.
- **`SurfaceContribution`.** The canvas's form, and the unit a feature ships as: adds `views`, `markers`,
  `layers`, `attach`, `beforePaint` and `afterPaint` (`ContributionFrameCtx`), and `requires`
  (`KIT_VERSIONS`, `checkRequirements`, `satisfiesRange`, `KitRequirements`, `RequirementMismatch`, the
  `versionCheck` prop).
- **Eligibility.** A set of conditions: `focus`, `offhand`, `always`, `claimed`, `capabilities`, `keymap`;
  the scope tier is derived from whichever is live (`liveScope`, `EligibilityState`; `always` outranks
  `claimed`).
    - The rule algebra underneath: `Rule`, `Selector`, `evaluate`, `describeRule`, `rulesExclusive`,
      `ruleCanHoldIn`, `buildRuleCtx`, `DEFAULT_ALLOWED_CAPABILITIES`.
- **Installing.** `<SceneCanvas ambient>` (`AmbientContributionsProvider`, `AmbientContributionsBoundary`,
  `useProvidedAmbient`); `alwaysOn`; `useContributions` and `ContributionsApi`, `assembleEntries`,
  `scopeBindings`; `mergeContributions`, routing's and core's (which also refuses a duplicate view or marker).
- **Worked examples.** The minimap (`views`, `actions`, `bindings`, `overlay`, `attach`), the HUD, rulers, the
  camera rig.

### 5.14 Presets

Written up: [Presets](reference/05-input/14-presets.md).

- **`FeaturePreset`.** What the `features` prop takes: actions, tools, includes, and other roles.
    - Its roles: `label`, `refines`, `toolActions`, `moveBehaviors`, `resizeBehaviors`, `snapSources`, `layers`,
      `chrome`, `chromeRules`, `pathEdit`, `routing`, `insertNodeFactories`, `insertKinds`, `shapes`, `properties`,
      `components` (`PresetComponentProps`), `contentHandlers`, `selection`, and `selectionChrome`. Two presets
      giving one key different values throw unless one `refines` the other.
- **Bundles and atoms.** A preset of actions, built-in tools, and includes can be split; one with any other role,
  a tool of its own, or `refines` works only whole (`isAtom`).
- **Core's presets.** `presets.view`, `presets.viewTools`; navigation is on while a preset with the id `'view'`
  is enabled. `BASELINE_ACTIONS`, `BASELINE_ACTION_IDS`, `PRESET_CHROME`, `PRESET_OWNED_CHROME`.
- **Editing's presets.** `select`, `selection`, `selectionChrome`, `outline`, `pick`, `move`, `resize`, `rotate`,
  `transform`, `insert`, `edit` and its parts, `arrange` and its parts, `pathfinder`, `booleans`, `ingest`,
  `draw`, `selectTools`, `selectToolsOffered`, `shapeTools`, `shapeToolsOffered` (§6).
- **A package's presets.** `@weasel-js/path-tools/presets` and `@weasel-js/text-tools/presets` (imported as
  `pathTools` and `textTools`), `createGridPreset`, `createSpacingHintsPreset`, `createReorderPreset`,
  `createClusterReorderPreset`, `createTextPreset`, and the rest; `createNodeKindPreset` (`NodeKindPresetSpec`,
  `nodeTraitsOf`).
- **Roles built from the canvas.** `build(ctx)` (`PresetBuild`, `PresetBuildContext`, `CanvasPickers`; tools and
  contributions) and `selection(store, options)` (`SelectionFactory`).
- **Presets as data.** `describePresets` and `PresetDescription` (core); `namedFeatures`, `FEATURE_PRESETS`,
  `FeatureName`, `FEATURE_NAMES`, `FEATURE_ACTION_IDS`, `KIT_STANDARD_ACTIONS` (editing).
- **Only what is imported ships.** Presets and bundle size.

### 5.15 Affordances and chrome

Written up: [Affordances and chrome](reference/05-input/15-affordances-and-chrome.md).

- **An affordance.** A reusable piece of interactive chrome: `regions(state)`, each with a shape, a paint,
  and the `hitKind` a press reports. Paint and hit-test come from one declaration (`hitAffordanceRegions`,
  `AffordanceRegionHit`, `regionsAt`, `CustomPaintContext`, `CommonAffordanceScratch`).
- **`ChromeState`.** Selection ids, derived bounds, the union box, and modifier flags; read-only.
- **Shipped affordances.** Corner and edge-midpoint resize handles (`createCornerResizeAffordance`), the
  rotation ring and badge (`rotationHandle`, `hitRotationHandle`, `DEFAULT_ROTATION_HANDLE_DISTANCE`), and
  core's path anchor affordances (`createPathAnchorAffordances`: segments, extension parts, anchors, controls).
- **`composeAffordanceLayer`.** A list of affordances as one registered layer.
- **Hits are claims.** `AffordanceHit`, owners, and `claimed` eligibility. Kit chrome reports `'shared'`; only a
  composed layer's region or a `LayerHit` (`layerAffordance`) can be `'exclusive'`. Chrome is hittable whatever
  tool is active, except ids the tool's `hides` lists. Kind predicates: `isResizeHandle`, `isRotateHandle`,
  `isAnchor`, `isControlHandle`, `isAnchorOrControl`, `isSegment`.
- **The selection overlay.** `SelectionChrome` and `SELECTION_CHROME`: outlines, resize handles, and the rotate
  badge; under `multiActive`, each member outlined and the handles on `MULTI_RESIZE_TARGET_ID`
  (`createSelectionOverlayLayer`, `createSelectionOutlineLayer`, `createSelectionHandlesLayer`,
  `composeSelectionPose`).
- **Chrome visibility.** Chrome ids, chrome-caps rules (`VisibilityRule`, `defaultVisibilityRules`,
  `resolveVisibility`, the `Condition` atoms), `chromeVisibility`, the `chromeRules` dep (`ChromeRulesDep`),
  `PRESET_OWNED_CHROME`, `gateLayer`, and hover tracking.
- **Mode decorations.** Painters that belong to a mode (`createModeDecorationLayer`, §5.19).

### 5.16 Picking

Written up: [Picking](reference/05-input/16-picking.md).

- **Ink, not boxes.** `geometry.picking`: `'shape'` (the default, a painter's ink), `'pose'` (the pose box), or
  `'pixels'` (the canvas's id frames, `pixelPickEvery`).
- **What counts.** A painter's `ink` (`NodeInk`, `DEFAULT_INK`, `shapeCoversPoint`, `findShapeInk`), the
  stroke's reach by side, and `pickTolerancePx`; editing's `pickTolerance` is in world units.
- **The walk.** `pickWalk` over a `PickSource` (`scenePickSource`, `adapterPickSource`), `passesPickGates`,
  `topmostOf`.
- **The pick index.** Broad boxes in the reach tree (`indexedCandidates`). The GPU id pass is separate: the
  `'pixels'` mode, `scenePickIds`, `MAX_PICK_ID`.
- **Custom picking.** `geometry.pickEvery`; `boundsOf` feeds chrome bounds only. kernel3d's ray pickers:
  `createPickNearest`, `createNodeAtPoint3dDep`, `createAreaSelect3dDep`, `screenBoxOf`.
- **Region selects.** The marquee always intersects; the lasso's `LassoHitMode` (`'centers'` among them) comes
  from the binding's `params.mode`. `hitTestRect`, `hitTestLassoPolygon`, `regionPickOptions`.
- **Routing traits.** `createNodeRouting` and `NodeRoutingEntry`, `routeKind`, and the shipped entries: what
  kind of target a node is.
- **Level of detail and picking.** A collapsed group is one item, for a point pick or a region select on the
  canvas's own view only.
- **Seeing it.** `PickHud`.

### 5.17 Cursors

Written up: [Cursors](reference/05-input/17-cursors.md).

- **Three sources.** An affordance's cursor, the predicted action's `cursor`, then the tool's; mid-gesture,
  the in-flight action's `activeCursor`.
- **The hover pump.** Predicting the drag route at the pointer, re-run on modifier changes.
- **The cursor sink.** The one writer of the element's cursor style.
- **Authored cursors** (`cursor`). Glyphs and marks baked to a CSS `url()` (`cursorFor`, `bakeCursor`), the
  size limit, rotation steps, marks (`markedGlyph`), and painted cursors too big to be one (`brushRing`,
  `createPaintedCursorState`, the painted-cursor layer).

### 5.18 Snapping

Written up: [Snapping](reference/05-input/18-snapping.md).

- **The pieces.** The `snap` dep (`SnapDep.begin`, its `SnapBegin`), a session (`at`, `angle`, `end`),
  sources, the resolver, and the readout (`snapReadout` dep, `SnapOutcomeStore`, the readout layer).
- **The model.** Probes by role (`origin`, `box`, `geometry`, `pointer`, `anchor`), loci (a point, a line,
  a plane), candidates (`required`, `holds`, target and fallback tiers), and the input subspace a gesture is
  held to (`along`, `plane`).
- **Ranking.** Required candidates first; then how much of the subspace the target tier pins, codimension
  within it, screen displacement, then order; reach in screen pixels (`targets.snapPx`).
- **Modifier roles.** `snap.constrain` (Shift) and `snap.suspend` (Ctrl); `SNAP_ROLE_MODS`, `snapMods`,
  and `SnapMods.hold`.
- **Sources.** Grid, ruler guides, sibling alignment, equal spacing, rotation (`rotationSnapSource`), path
  anchors and segments, measurement ends, handle angles (`createHandleSnapPreset`), 3D boxes, align planes,
  and ground grids.
- **Writing a source, and an action that snaps.** `useSnapSource`; session helpers (`createLazySnapSession`,
  `pointSnap`, `createSpanSnap`, `createBareSnapSession`, `createPointerSnapSession`); a host's own session
  from `gatherSnapCandidates`, `resolveHolding`, `resolvedSnapMarks`, and `snapSourcesFor`.
- **Configuring a canvas.** `snap={{ sources, omit, reachPx, enabled, anchors, originProjection, readout,
  readoutStyle }}`.
- **Angles and 3D.** The same resolver in one dimension and in three (`SNAP_ANGLE_STEP`, `stepAngles`;
  `Landing3d`, `projectSnapMarks`).

### 5.19 Modes and capabilities (`modes`)

Written up: [Modes and capabilities](reference/05-input/19-modes-and-capabilities.md).

- **Capability tags.** What a tool or contribution does, as `noun.verb` (`scene.edit`, `anchors.edit`,
  `view.navigate`): `CAPABILITY_VERBS`, `SHIPPED_TAGS`, `IMPLICIT_CAPABILITIES`, `capabilitiesAllowed`, `nounOf`,
  `verbOf`, `isShippedTag`.
- **Capability patterns.** What a mode's `allows` names: a tag with `*` for either half (`path.*`, `*.create`):
  `capabilitiesAllowing`, `capabilitiesBarring`, `checkCapabilities`.
- **Capability nouns.** The registry naming each noun for chrome: `registerCapabilityNoun`,
  `capabilityNounRegistry`, `capabilityNounOf`.
- **A mode.** `ModeDefinition`: what it allows, soft or strict, its scoping, its entry and exit
  (`ModeShortcut`, `shortcutOn`), its default tool (`defaultToolOf`), its label (`modeLabel`), and its
  workspace visual (`WorkspaceVisual`).
- **Shipped modes.** Normal, path edit, free transform, text edit, crop (`DEFAULT_MODES`, `defaultModeById`).
- **The registry and eligibility.** `createModeRegistry`, `activeModeOf`, `createActiveModeReader`,
  `eligibleForMode`; `isToolEligible` gates a tool, as a `ToolDef` or assembled, and `isContributionEligible`
  a contribution.
- **The mode machine.** `createModeMachine`: enter, exit, leave, commit, cancel, discard, attach, detach; a
  strict mode is one undo step, and so is a soft mode that keeps a journal. `enterModeOn`, `canEnterModeOn`.
- **Decorations and scoping.** Painters that belong to a mode (`createModeDecorations`); dimming what is out
  of scope (`createScopingDim`, `OUT_OF_SCOPE_ALPHA`).
- **On a canvas.** `<SceneCanvas modes>`, core's double-click triggers (`createModeTriggersContribution`)
  and layers (`createWorkspaceTintLayer`, `createModeDecorationLayer`), routing's mode shortcuts
  (`createModeShortcutsContribution`), the tool palette's mode filter, and path edit as a mode
  (`usePathEditMode`). React: `useModeMachine`, `useModeId`.

### 5.20 Content arriving

Written up: [Content arriving](reference/05-input/20-content-arriving.md).

- **Drop and paste are gestures.** `DropSpec`, `PasteSpec`, and `CarrySpec`, filtered by MIME globs
  (`mimeMatchesGlob`, `matchIngestTypes`), routed to `ingest` by default; `clipboard.pasteEvent` takes a
  text paste where the clipboard preset is on and ingest is not.
- **Items.** `IngestItem`, read from the event (`itemsFromDataTransfer`, `itemsFromClipboardData`,
  `itemsFromFiles`, `itemTypesFromDataTransfer`, `INGEST_STRING_MIMES`, `admitIngestMime`).
- **Content handlers.** What turns files, images, SVG, and text into nodes: a canvas's own
  (`<SceneCanvas ingestion>`), its presets' `contentHandlers` (editing's `ingest` preset brings
  `KIT_CONTENT_HANDLERS`; text-tools' `text` preset brings plain text), and the page-wide registry
  (`registerContentHandler`, `contentHandlerRegistry`), which starts empty. All are tried in priority
  order: `handlersFor`, `runIngest`, `couldClaim`, `IngestCtx`. `SceneCanvasApi.ingest`; the `ingest`
  action (`ingestAction`) and its drag preview.
- **Placement.** Where arriving content lands, and fitting it to the view (`arrivalBounds`).
- **Carry.** A press that begins on page chrome and ends over a canvas (`startCarry`): the tool palette's
  tools, diagram items, and labkit's palette.
- **The file picker.** `openFilePicker`.

### 5.21 Menus on a canvas

Written up: [Menus on a canvas](reference/05-input/21-menus-on-a-canvas.md).

- **`menu.context`.** The context-menu gesture (a right-click, Ctrl-click on Apple platforms, or a
  long-press nothing handled), Shift+F10, and the ContextMenu key; `contextMenuAction`, `openContextMenu`.
- **Menu definitions.** `MenuDef`, whose `menu` is a prefs group: rows naming registered actions, labels,
  separators, aliases, and value, compound, and app-defined leaves. `MenuWhen`, `MenuHit`, `OwnedMenuDef`, `MergedMenuDef`,
  `mergeMenuDefs`, `mergedMenuSchema`, `pickMenu`, `resolveMenu`, `resolveSchemaMenu`; the `menus` field on a contribution's
  routing and a `ToolDef`.
- **The host.** The `menuHost` dep (`createMenuHost`, `MenuHost`, `MenuOpenRequest`, `OpenMenu`,
  `useMenuHost`, `useMenus`); editing's `contextMenu` preset; the editor's `EDITOR_CONTEXT_MENUS`.
- **Drawing them.** In the DOM (`ContextMenuHost`, `useContextMenu`; §11.1) or on the canvas (the HUD's
  `attachMenuHost`; §11.6); the headless model is §11.5.

---

## 6. Editing

What the plugin packages add to a canvas. Each family is a preset an app opts into.

### 6.1 Selecting (`editing`)

Written up: [Selecting](reference/06-editing/01-selecting.md).

- **The select tool.** Picks on press (`select.pick`), marquees on an empty drag, clears on an empty click
  (`clearSelectionAction`); `select.deep` on Mod+Alt-press selects past every group; a press on a member of
  a multi-selection waits for release (`select.collapseDeferred`); range clicks (`between`, `rangeAmong`,
  `centersBetween`); `extendClickLocked`; the target predicates `isBodyOffChrome` and `isEmptyOffChrome`.
  `selectTools`, `SELECT_TOOLS`, `selectToolsOffered`.
- **Marquee and lasso.** The `areaSelect` and `lassoSelect` actions (`areaSelectAction`,
  `lassoSelectAction`, `selectFromLasso`), the marquee under every tool (`createAreaSelectContribution`),
  and the lasso tool (`LASSO_TOOL_OPTIONS`).
- **Entering groups.** Double-click into a group or a node that consumes its children
  (`createGroupEntryContribution`, `createEnterGroupAction`); leaving on Escape or a press outside
  (`createLeaveGroupAction`, `GROUP_LEAVE_PRESS_BINDING`).
- **Select all, deselect.**
- **Hosts of another dimension.** `usePickerSelectTool` and the `editing/engine` entry
  (`ENGINE_STANDARD_ACTIONS`).

### 6.2 Transforming (`editing`)

Written up: [Transforming](reference/06-editing/02-transforming.md).

- **Move.** A drag on the selection under any tool, or on an unselected body, which the press selects first
  (`selectPressedBody`); layouts and drops (`layoutDropTarget`, `reparentOnDrop`, `swapOnDrop`); followers
  (the `transformFollowers` dep, `TransformFollower`, `useTransformFollower`).
- **Clone.** Alt-drag, on the selection or an unselected body.
- **Resize.** Corner and edge handles (`edgeHandles`, `resizable`), the union box, rotated resize, minimum
  sizes (`data.minSize`, `minSizeOf`); the resize policy (`useResizePolicyDepSource`,
  `resizePolicyOptions`, `createResizeAction({ commit })`).
- **Rotate.** The rotation handle and its pivot (`pivot: 'union' | 'each'`).
- **Nudge.** Arrow keys: 1 world unit, or 10 (`COARSE_STEPS`) with Shift.
- **Flip.** About a `FlipPivot`, which may be a `SpatialReference`.
- **Duplicate and transform again.** Repeating the last move, nudge, rotate, resize, duplicate, or clone
  (not a flip); with nothing recorded, a duplicate offset by `DUPLICATE_OFFSET`. `RepeatableTransform`,
  `recordTransform`, `forgetTransform`, `lastTransform`, `transformSelection`;
  `createSelectionTransformContribution`.

### 6.3 Arranging (`editing`)

Written up: [Arranging](reference/06-editing/03-arranging.md).

- **Group and ungroup.** `groupAction`, `ungroupAction`.
- **Reorder.** `reorder.forward` and `reorder.backward`, each adjacent or extreme (`distance`); core's
  `ReorderDirection`, `ops.reorder`, `ops.setChildOrder`, `ops.moveToIndex`, `canBringForward`,
  `canSendBackward`.
- **Align and distribute.** Against drawn boxes, strokes included unless `boundsIncludeStroke` is false,
  and pose boxes without the `drawnBoxes` dep; `AlignReference`, `AlignEdge`, `DistributeMode`
  (`'centers' | 'gaps'`); the hooks `useAlign` and `useDistribute`; `alignDeltaFor`, `alignTargetBounds`.
- **Swap.** Two nodes trading places, by command (`swapOps`) or by drop (`swapOnDrop`); the `canSwap` dep.
- **Presets.** `group`, `reorder`, `align`, `distribute`, `swap`, and `arrange` (with `flip`); the
  `@weasel-js/editing/groups` subpath.

### 6.4 Style (`editing`)

Written up: [Style](reference/06-editing/04-style.md).

- **Fill and stroke actions.** `setFill`, `setStroke`, `setFillOpacity`, `setStrokeOpacity`,
  `setStrokeWidth`, `setVertexColor`; the `style` preset (`stylePreset`).
- **Active paints.** The paints new shapes take: `createActivePaints`, `ActivePaintsProvider`,
  `useActivePaints`, `DEFAULT_ACTIVE_PAINTS`; the color actions (`COLOR_ACTIONS`, on D, X, Shift+X, and `/`,
  and `color.focus`) and `createActivePaintsContribution`; painting the selection (`paintSelectionThrough`,
  `usePaintSelection`, the `activePaints` and `paintSelection` deps).
- **The eyedropper and opacity scrub.** The `colorAt` dep (`ColorAtDep`) and `<SceneCanvas sampleLayers>`;
  `OPACITY_SCRUB_NUDGE`, `OPACITY_SCRUB_STEPS`. Neither tool is in a preset.
- **Paint editors.** `PaintInput` and its kind bar, `PaintField`, `PaintEditorPopover`, `FillStrokeSwatch`,
  gradient handles (`GradientHandles`, and on the canvas `SceneGradientHandles`), mesh handles
  (`MeshHandles`), and pattern seeding (`seedPattern`, `seedImagePattern`) (§11.1).

### 6.5 Clipboard, duplicate, and delete (`editing`)

Written up: [Clipboard, duplicate, and delete](reference/06-editing/05-clipboard-duplicate-and-delete.md).

- **Copy, cut, paste.** Nodes between kit canvases, in the kit's JSON MIME (`WEASEL_CLIPBOARD_MIME`) with the
  same JSON as `text/plain`; the app writes other flavors (SVG with the JSON embedded) through
  `produceFlavors`, and the kit reads that SVG back (`kit:weasel-json`). Core captures and mints
  (`snapshotSelection`, `commitPaste`, `getPasteOffset`); `useClipboard`, `useClipboardOps`, the
  `ClipboardDep` the app sources, `clipboard.pasteEvent`, `PasteOmission`, `rasterToPng`; the editor's
  `useDocClipboard`.
- **Duplicate.** `duplicateSelection`, `copyOps`, `DUPLICATE_OFFSET`.
- **Delete.** With its removal closure (`removalClosure`, `hiddenSourcesTakenWith`): `createDeleteAction`,
  `commitDeleteToScene`, `hiddenSourceDeleteOps`, `createClipboardCutAction`.

### 6.6 Making shapes (`editing`)

Written up: [Making shapes](reference/06-editing/06-making-shapes.md).

- **Packages.** Also core: the insert dep's types, `InsertNodeFactories`, `createNodeKindPreset`, and the
  shape-kind table.
- **The insert action and dep.** A drag runs `insert`, which previews the node live and commits it; a click runs
  `place`. The `insert` dep mints the node (`build`, `peek`, `layer`); `insertLive`, `InsertIntoDep`, `InsertedNode`, `InsertedGroup`,
  `INSERT_DRAG_MODS`, `minSize`, and insert behaviors.
- **Shape tools.** Rect, ellipse, line, polygon, star in `SHAPE_TOOLS` and the `toolkit:shape` and `tools:shape`
  presets; the image tool, outside them, takes a `src`. `KIT_INSERT_KINDS` and a preset's `insertKinds`.
- **Style a new shape takes.** `shapeToolOptions`, `styleOptionLeaves`, `insertStyleOf`, `DEFAULT_SHAPE_PAINT`,
  `DEFAULT_STROKE_WIDTH`.
- **Node factories.** `insertNodeFactories` and overriding the `insert` dep; `createNodeKindPreset`.
- **Adjusting while inserting.** `insert.rotate` (polygon and star only) and `insert.reposition`.
- **Replaying in the last operation panel.** `insertParams`, `POLYGON_INSERT_PARAMS`, `STAR_INSERT_PARAMS`.

### 6.7 Booleans (`editing`, `geom/booleans`)

Written up: [Booleans](reference/06-editing/07-booleans.md).

- **Packages.** Also core (live boolean groups: `booleanGroupFields`, `booleanOfChildren`, `booleanOfPaths`,
  `BooleanShapeOp`) and path-tools (the Shape Builder).
- **Pathfinder.** Unite, Minus Front, intersect, exclude, divide, crop, trim, and merge; the `pathfinder` and
  `booleans` presets; `PATHFINDER_KEYMAP` (held keys behind the leader Alt+P) and `PATHFINDER_STROKES`.
- **The booleans adapter.** `useBooleans`, `useBooleansAdapter`, `createSceneBooleansAdapter`, `applyBooleanOp`,
  `previewBooleanOp`, `resolveBooleanOperands`, `commitBooleanPieces`, `createScenePiece`, `BooleanStrokes`.
- **Live boolean groups.** Make (`makeBooleanGroupAction`, `makeBooleanGroup`, `booleanGroupOps`); edit by changing
  `data.boolean` (the property panel's "Boolean" section, `booleanGroupRouting`) or entering the group; release with
  `ungroupAction`, which dissolves any node that `consumesChildren`.
- **The Shape Builder tool** (`path-tools`). `planShapeBuilder`, `facesAlong`, `pathFacePieces`.

### 6.8 Paths (`path-tools`)

Written up: [Paths](reference/06-editing/08-paths.md).

- **Packages.** Also core (the extension seam's `PathEditExtension`, `PathRepresentation`, `EditAnchorsDep`; where
  a path is stored, `classifyPathStorage`) and geom (the constraint solver).
- **Path nodes.** A path in a polygon pose or in `data.path` under a rect pose; compound paths and
  `releaseCompound`; fill rules.
- **Path edit.** Opening a path (`enterPathEditAction`, the path under the pointer first), anchors and handles,
  `bendSegment`, `insertPathAnchor`, `convertSegments`, `setAnchorField`, `retractHandles`,
  `makeHandlesSymmetric`, anchor nudges, the anchors tool, and the anchor-selection commands.
- **Drawing tools.** The pen, the pencil, the spiro pen (`setSpiroKind`, `releaseSpiro`).
- **Cutting tools.** Slice (`useSliceTool`, cuts every path the cut crosses); Snip; `cutPathAtAnchor` and
  `snipAtCrossings` ("Cut at Crossings").
- **Path commands.** On whole paths: `joinPaths` (`createJoinPathsAction`), `simplifyPath`, `offsetPath`,
  `resamplePath`, `reversePath`. On the open path's selected anchors: `averageAnchors`, `addExtremeAnchors`,
  `setPathStart`. `createLivePathEditAction`.
- **Outlines.** Create Outlines and Outline Stroke; `CreateOutlinesAdapter`, `createSceneOutlinesAdapter`.
- **Shaping tools.** Sand, Tug, Reach, Knead, Bridge, Drape, Fairing (`fairAnchors`), Poise and Equalize
  (`equalizeHandles`).
- **Aids.** The curvature comb, direction arrows, handle locks, handle snapping; the `pathEdit.show.*` toggles,
  `pathEditAidsSchema`, `pathEditAidsVisibility`.
- **Constraints.** Relations that hold through edits; `linkAnchor` and constraint links across nodes.
- **Fillets.** Corner widgets and commands; `useFilletControls`.
- **Stroke width.** The Girth tool and per-vertex widths.
- **The extension seam.** `PathEditExtension`, `createPathEditHost`, and path edit as a mode. path-tools'
  `PathEditStore` (the host) is not core's `PathEditStore` (a commit function).
- **Settings and tool sets.** `pathToolsKitSettingsSchema`, the tool sets, `usePathToolsTools`.
- **Which gesture does what.** Drags on a path's parts, clicks, brush strokes, box handles, and commands.

### 6.9 Path effects and warps (`path-tools`)

Written up: [Path effects and warps](reference/06-editing/09-path-effects-and-warps.md).

- **Packages.** Also core (effects as scene data, `core/scene/pathEffects/`, `domains/pathEffects/`) and
  `@weasel-js/geom/warp`, with pin warps in `@weasel-js/geom/warp/pins` (optional peer `earcut`).
- **Effects.** Tween, bend along, repeat along, text along, roughen, zigzag, pucker and bloat; the
  `pathTools.pathEffects` preset.
- **Sources.** Text along, roughen, zigzag, and pucker and bloat hide their sources by default; tween, bend along,
  and repeat along only with `hideSources`. Edit (`editPathEffect`), release, and expand; `setEffectPath`,
  `setTweenSpine`, `releaseTweenSpine`.
- **Text along a path.** Its options and limits; editing its text through the effect (`editEffectText`,
  `effectSourceFor`).
- **Warps.** Plane, cloth, and pin warps; `configureWarp`, `WARP_TOOLS`, the `pathTools.warp` preset. Held warps
  (`HeldPathWarp`, `withPathWarp`, `resolvePathWarp`) and expanding them; the old kind names `distort`,
  `envelope`, and `puppet` still load.
- **Saving.** An effect round-trips to SVG through `effect` and `depends-on`; a warp is written as its warped path
  only.

### 6.10 Text on a canvas (`text-tools`, `text-dom`)

Written up: [Text on a canvas](reference/06-editing/10-text-on-a-canvas.md).

- **The text node kind.** Its painter, routing (`textNodeRouting`), properties (`TEXT_PROPERTIES`), and inserts
  (`textNodeFactory`); `textBoxOf`, `textPoseOf`, `textLayoutScale`, `textFrameOf`, `textOutlineOf`,
  `textEffectItems`; `createTextPreset`, `createTextToolsPreset`.
- **Editing in place.** The contenteditable overlay (`useSceneTextEdit`, the `textEdit` dep, `textEditJoin`),
  `enterTextEdit` and `enterTextEditAt`, the edited node painted without its text (`drawOneWithoutEditedText`,
  `withoutText`), drafts shown through overrides, range styling, `DropEmpty`.
- **The text and sticky-note tools.** `TEXT_TOOLS`, `useTextToolsTools`, `TEXT_TOOL_OPTIONS`,
  `STICKY_TOOL_OPTIONS`, `stickyNodeFactory`, `STICKY_DEFAULTS`.
- **Plain-text paste.** `createTextHandler`, `textContentHandler`.
- **Text outside a scene.** `createTextLayer`.
- **`textTools.whiteboard`.** A ready-made open canvas; it does not bring editing's `ingest`.

### 6.11 Placement aids (`guides`)

Written up: [Placement aids](reference/06-editing/11-placement-aids.md).

- **Grids.** `createGridPreset`, `createGridLayer`, per-axis spacing rules, a container's own grid (`GridScopes`,
  `GridOwners`, `sceneGridRegions`, `regionAt`), cell highlight (`createCellHighlightLayer`, `useGridCellHover`,
  `pointToGridCell`, `roundToCell`, `gridFit`); line queries (`gridLines`, `resolveGridLines`, `linesNear`,
  `nearestLine`, `linesIn`, `cellOf`).
- **Rulers and guides.** `createRulers` (drawn by ui-canvas's `<Rulers>`), `rulersSchema`, `rulerTicks`,
  `rulersLayout`, `createRulerFrameLookup`, `rulerPartAt`; dragging guides off a ruler. Guides live in a
  `GuideStore` outside the scene, not in the document: `useGuides` (in memory, no history of its own),
  `createGuidesLayer`, and the ops `createAddGuideOp`, `createReplaceGuideOp`, `createRemoveGuideOp`.
- **Alignment and spacing.** Sibling edges (`deriveAlignmentGuides`, `siblingBounds`), equal gaps (`matchSpacing`,
  `measureGaps`), spacing hints (`createSpacingHintsPreset`), distance readouts
  (`createDistanceReadoutContribution`, `measureDistances`).
- **Layout strategies.** (§3.9) `createPerContainerStrategy`.

### 6.12 Measuring (`measure`)

Written up: [Measuring](reference/06-editing/12-measuring.md).

- **Measurements are nodes.** On an annotation layer, saved and undone with the document; `MeasureData`, each end's
  unit-scope frames (a measurement reads in modeled units), `measureNode`, `measurePose`, `MEASURE_PAINTER`.
- **Reading one.** `measureBetween`, `measurementOf`, `measureEndsOf`, `measureMagnification`.
- **State and the canvas half.** `createMeasurements` (`picked`, `draft`, `measuring`), `measureIds`,
  `currentMeasureId`, `createMeasurementsContribution`, `MEASURE_ACTION_IDS`, `MEASURE_LAYER_ID`.
- **The measure tool, and picking a measurement under any tool.** `useMeasureTool` (`angleStep`), `MEASURE_TOOLS`,
  `measureHitAt`, `measureEndSource` for snapping; delete, clear all, and unpick.
- **Move by and Rotate by.** World offsets, through editing's `transformSelection`, so Transform Again repeats
  them.
- **The readout.** `<MeasureReadout>`.

### 6.13 Symmetry (`symmetry`)

Written up: [Symmetry](reference/06-editing/13-symmetry.md).

- **A symmetry group.** A container whose copies are drawn from its real children; `createSymmetry` and its
  `SymmetryController` (`update`, `preview`, `bake`, `contribution`); the `insertInto` and `pathSymmetry` deps.
- **Kinds.** Mirror, both, point, radial, kaleidoscope, repeat, wallpaper (all seventeen groups: `WALLPAPER_GROUPS`,
  `wallpaperSpec`, `latticePoints`, `MAX_WALLPAPER_COPIES`); `symmetrySchema`, `symmetrySpecFor`.
- **The guide and its handles.** `createSymmetryGuideLayer`, `guideHandles`, `createSymmetryHandleAction`.
- **Editing through copies.** A click on a copy selects the child it copies (core's pick, §3.8); path edits stay
  symmetric under the kind's point group (`editSymmetries`, `symmetryOf`), so never inside a `repeat`.
- **Baking and saving.** `bakeSymmetry`, `carryPose`; `symmetryRegistry` (`SYMMETRY_COPIES_KEY`,
  `SYMMETRY_CLIP_KEY`), which a scene needs to save one.
- **The session hook.** `useSymmetrySession` (`@weasel-js/symmetry/react`).

### 6.14 Rigging (`rig`)

Written up: [Rigging](reference/06-editing/14-rigging.md).

- **The bone tool and the weight tool.** Editing `data.skeleton` and `data.skin`, one undo entry per edit, which
  may hold several ops (§8.7). `useRigTools`, `RIG_TOOLS`, keys J and W; both carry `rig.edit`.
- **Which node is the rig.** `rigOfSelection`, `placedRig`, and the state the tools share (`RigEditState`,
  `createRigEditState`).
- **Actions.** `bone.shape`, `bone.pick`, `bone.remove`, `bone.deselect`, `weight.paint`, `weight.dab`;
  `WEIGHT_TOOL_OPTIONS`, `WEIGHT_BRUSH_PARAMS`, `DEFAULT_WEIGHT_RADIUS_PX`, `weighedPaths`; core's `PaintedSkins`.
- **Chrome and settings.** `createBoneOverlay`, `createWeightOverlay`, `JOINT_RADIUS_PX`, `POINT_RADIUS_PX`,
  `rigKitSettingsSchema`.

### 6.15 Brushes and tool options (`brush`)

Written up: [Brushes and tool options](reference/06-editing/15-brushes-and-tool-options.md).

- **Packages.** Also cursor (the ring: `brushRing`, `BrushRingUnit`, `CURSOR_MAX_CSS_PX`) and routing (stepping
  and sharing tool options).
- **A brush size is a tool option.** Stepped by `[`, `]`, and Shift+wheel (`ToolOptionStep`, `toolOptionSteps`,
  `WHEEL_SIZE_STEP_PX`, `WHEEL_SIZE_MAX_STEPS`, `WHEEL_SIZE_BURST_MS`), in `PX_UNIT`.
- **Sharing one size.** `shareBrushSize`, `BRUSH_SIZE_PX`, `shareToolOptions`, `SHARED_TOOL_OPTIONS`.
- **The ring cursor.** Painted past 128 CSS px.
- **The brush tools.** Sand, Knead, and Weight (`SAND_TOOL_OPTIONS`, `KNEAD_TOOL_OPTIONS`, `WEIGHT_TOOL_OPTIONS`).

### 6.16 The last operation

Written up: [The last operation](reference/06-editing/16-the-last-operation.md).

- **Packages.** `routing` (the model), `ui-canvas` (the panel).
- **Params after the fact.** The last operation's params, edited in a panel (`LastOperationPanel`). An
  operation is a command, a drag whose handle has `replay`, or a control's edit through
  `ActionsRegistry.begin`.
- **Adjusting.** `LastOperation.adjust` undoes and reruns with the merged params; when the rerun pushes one
  entry it takes the old one's place, and when it pushes more or none the operation is dismissed or held.
- **Where a change is kept.** `ActionTuning.keep` and `bindKeep`; otherwise session params for that action.
- **When it ends, and scopes.** Any other change to the history, `dismiss()`, a failed adjust, a tool change
  (for a gesture's), or its scope unmounting; one `LastOperationStore` at the root of the actions tree.
- **The selection snapshot.** The `selectionSnapshot` dep (`SelectionSnapshotDep`) the rerun restores.
- **Writing an action that replays.** `params` and `OngoingHandle.replay`/`OngoingHandle.params`.
- **Reading it.** `useLastOperation`, `useLastOperationStore`, `lastOperationOf`.

---

## 7. Text

The text engine has no scene and no renderer in it. Canvases, the HUD, charts, and exports all lay text out
through it.

### 7.1 Runs and styles (`text`)

Written up: [Runs and styles](reference/07-text/01-runs-and-styles.md).

- **Styled runs.** `StyledRun`, `toRuns`, `runsToPlainText`, `isTextData`; what a run can and cannot express.
  `bold`, `underline`, `strikethrough`, and `overline` are additive; `italic: false` sets a run upright.
- **Styles.** `TextStyle`, `DEFAULT_TEXT_STYLE`, `resolveTextStyle`, `resolveRuns` (`ResolvedRun`,
  `resolveRunFace`); paint is not part of a style. Script presets (`scriptMetrics`), case transforms
  (`transformRunTexts`), and small caps.
- **Styling a range.** `styleAtRange` (`MIXED`), `applyStyleToRange`, `patchRangeStyle`, `effectiveRangeStyle`,
  `setFlagOverRange`, `unboldOverRange`, `clearScriptOverRange`.
- **Inline grammar.** `runsToMarkdown`, `markdownToRuns`, `RunGrammar`, `MARKDOWN_RUN_GRAMMAR`.

### 7.2 Layout and paint (`text`)

Written up: [Layout and paint](reference/07-text/02-layout-and-paint.md).

- **Layout.** `layoutRuns`: a finite `maxWidth` wraps (`TextStyle.wrap` is read by `textPoseLayoutInput`),
  alignment and `justify`, line height, tab stops; kerning always from the face's pair table or the shaper.
  Line breaking (`lineBreakOpportunities`).
- **Caches.** `cachedLayoutRuns`, `cachedPaintRuns`, `evictRuns`; the layout key leaves paint and decorations
  out, so recoloring reuses layout.
- **Text poses and fitting.** `layoutTextPose`, `textFitScale`, `bakeTextFit`, `fitBoxToText`.
- **Measurement and hit-testing.** `measureTextBounds`, `textLineBoxes`, `caretIndexAt`,
  `textPoseContainsPoint`.
- **Paint.** `paintRuns`: glyph groups by face and paint, and decorations (`decorationMetrics`); synthetic bold
  and italic. On a 2D canvas: `renderLabel`, `createMarkdownRenderer`.
- **Text as paths.** `textToPath`, `textToPathsByPaint`, `loadTextOutlines`, and glyph outlines for booleans
  and Create Outlines.

### 7.3 Fonts (`font`)

Written up: [Fonts](reference/07-text/03-fonts.md).

- **The font registry.** Families, variants, and fallback within a family; `warmFonts`, `isFontPending`,
  `listFontWeights`.
- **Glyph tiers.** Baked MSDF atlases, runtime canvas SDF, and outlines, resolved per glyph through an ordered
  chain (`resolveGlyph`); a pending miss lays out as nothing. Outlines take over above the renderer's
  `OUTLINE_MIN_SCREEN_PX` (`textOutlineMinScreenSize`), for a family with no atlas at every size, and for a
  stroked run.
- **Faces from files.** `registerFontOutlines`; formats that load; collections and embedding
  (`@weasel-js/font/sfnt`, `fontEmbedding`).
- **Machine fonts.** Installed families and switching them to outlines (`enableLocalFontOutlines`).
- **Fallback policy.** `substitute`, `canvas`, `none`.
- **Emoji and color glyphs.** A fourth paint source, `'color'`, on the canvas tier's RGBA pages
  (`resolveColorCluster`).
- **Late glyphs.** `subscribeGlyphReady`, `faceGeneration`, `glyphGeneration`.
- **Without a browser.** `font/metrics`.
- **In the DOM.** `cssFontFamily`, `cssFontFamilyLoading`.
- **Generating an atlas.** `npm run gen:font`.

### 7.4 Shaping and direction (`text-shaping`, `bidi`)

Written up: [Shaping and direction](reference/07-text/04-shaping-and-direction.md).

- **Packages.** The seams that plug both in (`registerShaper`, `registerBidi`) are in `text`.
- **Shaping.** HarfBuzz through `loadShaper` and `registerShaper` (`TextShaper`, `ShapedGlyph`,
  `ShapedCluster`): joining, conjuncts, marks, and ligatures from HarfBuzz's defaults; small capitals (`smcp`);
  language forms from `lang`. Letters join across runs, and a ligature forms only within one.
- **Bidi.** `analyze` per paragraph, `reorder` per line, mirroring (`mirrorOf`, `pairedBracket`); the UAX #9
  rules it implements, from Unicode 16.0.0 (`UNICODE_VERSION`); `registerBidi` (`BidiEngine`).
- **What each needs.** Outlines (a face with a font file) for shaping; bidi alone for non-joining scripts; a
  shaper without bidi leaves joined right-to-left text in logical order. Warnings when one is missing.

### 7.5 Editing text in the DOM (`text-dom`)

Written up: [Editing text in the DOM](reference/07-text/05-editing-text-in-the-dom.md).

- **`useTextEdit`.** An overlay set in the same face, size, and alignment as the canvas, placed every frame
  (`TextEditScreenPose`); it waits on fonts (`TEXT_EDIT_FONT_HOLD`) and keeps its own undo until the edit
  commits.
- **Runs and the DOM.** `runsToDom`, `domToRuns`, `replaceRunRange`, `runStyleAt`; caret mapping
  (`charOffsetToDomPosition`, `domPositionToCharOffset`).
- **Styling a range.** Style toggles and their shortcuts (`StyleToggle`).
- **Paste and drop as runs.**

---

## 8. Motion

Time, and everything that changes with it. Animation is shown through overrides and holds, and written to
the document only where a motion ends.

### 8.1 Clocks (`clock`)

Written up: [Clocks](reference/08-motion/01-clocks.md).

- **A clock.** A position (`elapsed`) moved by a signed `rate`, across one pass or many (`createClock`,
  `Clock`, `ClockHandle`, `clockPosition`).
- **Ramps, seeking, and loops.** `ClockSpec`: `duration`, `origin`, `rate`, `speed`, `loop`, `seekable`,
  `step`; the `Clock` methods `ramp` and `seek`.
- **Shown time.** Per pass; `declare`, `override`, `holdAt`, `holdPosition`.
- **Readings.** `readingAt`, `nextReading`.
- **A registry of clocks.** One frame loop for all (`createClockRegistry`, `useClockLoop`); a clock whose every
  registration watches an element, none in view, is not advanced (the registry's shared clock always is).
- **What takes a clock.** The animator, a simulation, a lab's trial, a presented lab, a forge story's timeline.

### 8.2 The animator (`animator`)

Written up: [The animator](reference/08-motion/02-the-animator.md).

- **One frame loop.** `useAnimator`, or `createHostedAnimator` without React; pause, resume, time scale,
  `cancelKey`, `pauseKey`, `resumeKey`, `isActive`, `keepAlive`, `onTick`. The loop stops while the document is
  hidden; on a `clock` it is gated as that clock is.
- **Primitives.** `tween`, `spring`, `physics`, `decay`, `loop`, `tweenLoop`, `stagger`; `watch` and `live`
  observe what runs (`AnimationHandle`, `PhysicsHandle`).
- **Running backward.** A negative time scale (`setTimeScale`, a handle's, `setTimeScaleByKey`) or a clock moving
  back, and how each primitive ends at its start.
- **Slew.** A value that follows another at a bounded rate (`createSlew`, `slewToward`).
- **blits underneath.** Tweens, springs, path values, per-animation clocks, and due-time timers are blits
  voices; the animator still runs its own clock, its table, loops, staggers, timelines, and holds.

### 8.3 Targets and holds (`animator`)

Written up: [Targets and holds](reference/08-motion/03-targets-and-holds.md).

- **A target.** One value the animator moves: how to read and set the committed value, and what to show
  (`createTarget`; `commit`, `stop`, `readInto`, `publish`); its axes (`TargetAxes`, `AxisName`).
- **Offsets add.** A tween or spring commits its destination at the start and contributes what it has left
  to travel; a second animation bends the first.
- **Holds stand in.** `animator.hold`: a value shown in place of the committed one; weights, `composite`,
  angle axes, and `axes` to hold part of a target.
- **A hold over a move.** What a hold covers of a destination behind it.
- **Leaving never moves the value.** Cancel and release commit where things stand.
- **Interrupting.** `cancelKey` and `interrupt` (`true`, `'target'`, `false`), and a spring starting at the
  velocity of what it interrupts; `checkTargetTween` and `checkTargetSpring` refuse bad options up front.
- **Target tables.** `createTargetTable`: thousands of like values as rows of flat arrays; `holdRows`,
  `readInto`.
- **Element targets and the compositor.** `createElementTarget`; `compositor: 'off' | 'auto' | 'require'`,
  the rules for a hand-off (`COMPOSITOR_PROPERTIES`, sampling limits), taking a run back, and what it buys and
  costs.

### 8.4 Timelines and clips (`animator`)

Written up: [Timelines and clips](reference/08-motion/04-timelines-and-clips.md).

- **Packages.** `sceneClipTargets` is core's.
- **Tracks.** Keyframe tracks (`sampleTrack`, the `Track` types; `Keyframe.handles`, `KeyEasing`), events,
  nested timelines (`rate`, `loop`, `remap`, `shown`), and windows (`rangeTimeline`, `timelineEnd`,
  `nestedRun`).
- **`animator.timeline`.** Tracks over targets, with weights; events booked ahead on a clock (`book`,
  `lookahead`, `maxLate`).
- **A clip is a timeline as data.** `{ version: 1, tracks, duration, loop, ranges }`, with names where a live
  timeline holds functions; the live track carries those names too, and `toClip` refuses one without them.
- **Binding.** `bindClip(clip, binder)`, `ClipBinder`, `BoundClip`, `toClip`, and `sceneClipTargets`
  (`pose:<id>`, `rig:<name>`, `data:<id>.<field>` through `lenses`).

### 8.5 Animating a scene (core)

Written up: [Animating a scene](reference/08-motion/05-animating-a-scene.md).

- **Packages.** The vertex-color helpers are `animator`'s.
- **Pose targets.** `adapter.poseTarget(id)`, `scenePoseTarget`, `createPoseTarget`, `poseAxes`, and
  `createWrittenPoseTarget` for a store with no overrides.
- **Moving poses.** `tweenPose`, `springPose`, `staggerSpringPose`; `rewind: true`, a move that follows undo.
- **Animating writes.** `animateOnSetPose`, the `poseTransition` prop (`bindPoseTransition`,
  `usePoseTransition`), lifecycle animation on add and remove (`animateLifecycle`, `createDepartures`).
- **Reflow glides.** The `reflowTransition` prop (`createReflowTransition`), `useAnimatedReflow`: siblings
  easing as a layout reflows.
- **Momentum and coasts.** `momentum`: a thrown node, coasting by write or on targets.
- **Pose runs.** `usePoseRun`: poses published per frame through a hold and committed once.
- **The camera.** `ViewAnimationApi.viewTarget`, `useViewAnimation`, `camera.target`, `camera.animator`; a
  shake is an animation added to the camera's.
- **Vertex colors.** `tweenVertexColors`, `springVertexColors`, `staggerVertexColors`.
- **Data targets.** Animating a field of node data (`sceneDataTarget`, `DataLens`).
- **Path motion.** A node traveling along a path (`pathMotion`).
- **Pose blending.** Through a hold's `weight`, `axes`, and `composite` (§8.3), and rig weights (§8.7).
- **Why scene nodes cannot go to the compositor.** The hand-off takes only `createElementTarget`'s targets.

### 8.6 Presentation (core)

Written up: [Presentation](reference/08-motion/06-presentation.md).

- **Stepping through pages.** The presentation contribution (`createPresentationContribution`) and its
  actions: `present.step` (`by`, `end`) and `present.go` (`to` a page by id or index).
- **Stepping a camera directly.** `stepPresentation`, `pageShown`, `viewCamera`, `createCanvasCamera`; the glide
  and the fit.

### 8.7 Rigs and skins (`animator`, core, `rig`)

Written up: [Rigs and skins](reference/08-motion/07-rigs-and-skins.md).

- **A skeleton.** Joints in a parent chain; `resolveSkeleton`, `skeletonAxes`, `jointAxes`, `IDENTITY_JOINT`,
  `motionsFromRest`, `mirrorPose`. Editing one: `addJoint`, `moveJoint`, `removeJoint`, `jointAt`,
  `jointPositions`.
- **Inverse kinematics.** `solveIk` (`SolveIkOptions`, `IkPoint`, `IkLimit`, `IkResult`): cyclic coordinate
  descent, a two-joint chain solved analytically first.
- **A rig.** A skeleton bound to nodes (`bindRig`, `useRig`); its pose is one target, `rig.target`; `RigApply`,
  `RigApplyContext`, `rigidRigApply`.
- **Bindings and skins.** A whole node riding a joint, or each point of a path by weight (`skinPath`,
  `autoSkin`, `AutoSkinOptions`, `toSkinPolygon`); painting weights (`brushWeights`, `jointShares`,
  `setJointWeights`, `dropSkinJoints`).
- **A rig in the scene.** `data.skeleton`, `data.skin`, `data.joint` (`RigNodeData`, `RigNodeParts`,
  `RigNodeSource`); `rigFromNode`, `rigMembersOf`, `placeSkeleton`, `unplaceSkeleton`, `dataRestPath`,
  `useRigNode` (`UseRigNodeOptions`, `PaintedSkins`, `RigScene`, `SkinScene`, `RestPath`, `StorePath`).
- **Editing a skinned path.** Weights carried through anchor edits (`remapSkin`).
- **Where the blend runs, and what it costs.**

### 8.8 Simulation (`simulation`)

Written up: [Simulation](reference/08-motion/08-simulation.md).

- **An integrator and nothing else.** `createSimulation`: semi-implicit Euler (d3-force's step), `tick`, one,
  two, or three dimensions (`SimulationDimensions`, `SIMULATION_AXES`, `SimulationAxis`, `SimulationNode`);
  `setNodes`, `setForces`, the `random` option.
- **Forces.** d3-force's protocol, unchanged (`SimulationForce`).
- **Alpha and settling; reheating.** `isSettled`; `DEFAULT_ALPHA_DECAY`, `DEFAULT_ALPHA_MIN`,
  `DEFAULT_VELOCITY_DECAY`.
- **The kit does not write to the scene.** `onTick` and committing one op when settled.
- **On a loop or a clock.** `useSimulation` (`RunningSimulation`'s `restart` and `stop`; `onEnd`, `clock`); at most
  64 steps a frame.

### 8.9 Data joins (`d3`)

Written up: [Data joins](reference/08-motion/09-data-joins.md).

- **`d3Bind`.** An array bound to a scene's leaves by key: `pose`, `payload`, `join`, `enterFrom`, `exit`; the
  `layer` and `poseDescriptor` options (`D3BindOptions`, `D3Binding`).
- **Selections.** `D3Selection`'s `filter`, `each`, and `interrupt`.
- **Transitions.** Chained, delayed, and removing on end, over the animator (`D3Transition`): named transitions,
  `tween`, `on`, `ease`, `duration`, `interrupt`, `transitionCancelKey`.

### 8.10 Sound (`audio`)

Written up: [Sound](reference/08-motion/10-sound.md).

- **An engine with no weasel dependencies at run time.** `createAudioEngine`: voices, buses, loading, and playing
  (`createSoundCache`, `createBusGraph`, `createVoicePool` and its steal policies); `registry` is inlined.
- **Lookahead scheduling.** Why sound is booked ahead on the audio clock, never triggered on a frame; the
  worker timer; late passes (`createScheduler`, `createTickTimer`, `onLate`, the `'stale'` drop on resume).
- **Synth voices.** Notes and noise, on nodes or in a worklet; the kernels (`createNoteKernel`,
  `createNoiseKernel`, `renderNote`, `renderNoise`), `PARTIAL_PRESETS`, `biquadCoefficients`, `biquadResponseDb`,
  and the patch checks (`checkWave`, `checkFilterType`, `checkNoiseColor`, `checkOscillatorWave`).
- **Space.** Positional audio in 2D and 3D.
- **Notes and patterns; generative scoring.** `patternVoicePeaks`, `SCORE_CUES`, `readScoreCue`.
- **Insert effects, a patchable graph, analysis, and streaming.** `impulseResponse`; a stream voice's limits.

### 8.11 Motion from files

Written up: [Motion from files](reference/08-motion/11-motion-from-files.md).

- **Animated SVG, read.** In the root entry: `parseSvg`'s `ParseResult.clip` (SMIL and CSS in one clip),
  `animatedShapes`, `animatedTransforms` (`AnimatedShape`, `AnimatedTransform`, `SvgAnimatedFrom`,
  `SvgAnimatedPaint`); played through `svgClipBinder` (`SvgClipBinderOptions`, `SvgClipScene`, `SvgTrimTargets`).
- **Animated SVG, written.** `svg/animate`: `serializeCssAnimatedSvg` (`CssAnimatedOptions`, `reducedMotion`),
  `serializeSmilAnimatedSvg`, `dashTracksOf`, `TrimEdges` (§9.3).
- **Lottie.** `readLottie` (`ReadLottieOptions`, `LottieImport`), `writeLottie` (`WriteLottieOptions`), which keys
  only opacity and trim edges; `lottieShapesOf` (§9.7).

---

## 9. Data in and out

### 9.1 Documents in storage

Written up: [Documents in storage](reference/09-data-in-and-out/01-documents-in-storage.md).

- **Packages.** `editor`, `storage`, `prefs`.
- **A scene snapshot and its history.** (§3.19) Reviving one: `nodeSpecsFromSnapshot`, `docFromSnapshot`,
  `adoptSnapshotPages`, `snapshotRebuildsTree`, `SnapshotLoadOptions`.
- **Session persistence and autosave.** (§13.1) `useSessionPersistence`, `useAutosave` (`SessionPersistenceOptions`,
  `AutosaveOptions`, `SessionWrite`); the order a save writes in; `readStored`, `writeSession`, `isUnreadableKey`,
  `SessionEntry`, `savedAtOf`; `openSessionRecords` (`OpenSessionOptions`) moving a session from `localStorage` to
  IndexedDB; `sessionSaveReporter`, `SessionSaveNotice`.
- **Preferences.** (§12.2) Beside a document: `EditorShell`'s `prefs` (`EditorPrefs`).

### 9.2 Export (`export`)

Written up: [Export](reference/09-data-in-and-out/02-export.md).

- **Regions.** `ExportRegion`: a page, a selection, the view, or any world rect (`pageRegion`, `pageRegionSource`,
  `pageRegionsSource`, `selectionRegion`, `selectionRegionSource`, `selectionRegionsSource`,
  `SelectionRegionOptions`); a region carries its own name.
- **A registry of formats.** PNG here (`exportRegionPng`, `regionRenderArgs`); SVG and PDF registered by their
  packages (`exportFormatRegistry`, `exportFormats`, `registerExportFormat`, `pickExportOptions`).
- **`exportPages` and `exportRegions`.** Scale (PNG only), background (`ExportBackground`, `exportBackgroundOf`).
- **Diagnostics.** What was skipped, `strict` (`ExportIncompleteError`), `exportReporter`; a retry when the scene
  changes mid-export (`captureExport`, `ExportCaptureSteps`, `EXPORT_CAPTURE_ATTEMPTS`, `ExportRevisionError`,
  `regionsOfOne`, `exportRegionsOf`).
- **A region is of the document.** No camera, no parallax; capturing a camera is a render (§4.10).

### 9.3 SVG (`svg`)

Written up: [SVG](reference/09-data-in-and-out/03-svg.md).

- **In.** `parseSvg`, `svgNodesToKitDrafts`, `addSvgDrafts`, `svgDraftSpecs` (`SvgDraftSpecsOptions`,
  `SvgDraftSpec`), `fillDataFromSvg`, `strokeDataFromSvg`, `svgDocumentPages`, `svgDocumentBackground`;
  stylesheets (`evaluateMediaQuery`, `DEFAULT_MEDIA_ENVIRONMENT`, `evaluateSupports`, `specificity`,
  `compareSpecificity`, `splitTopLevel`, `CascadeLayers`), raster images, markers.
- **Out.** `svgNodesFromKit`, `warmSvg`, `serializeSvg`, `exportDocumentSvg`, `documentSvgNodes`, `svgNeeds`,
  `svgBoundsOf`, `svgTextOutlines`, `svgLeafFromKit`, `svgImageFromKit`, `svgPaintFromKit`, `svgStrokeFromKit`,
  `escapeAttr`, `escapeText`; a file weasel reopens as the scene it was (`SCENE_META_NAMESPACES`,
  `SCENE_META_NS`, `SCENE_META_PREFIX`, `sceneMetaOf`, `withSceneMeta`, `generatorAttrs`).
- **As an export format.** `exportRegionSvg`, `regionSvgNodes`, `registerSvgExport`, `SVG_EXPORT`,
  `SvgExportOptions` (§9.2).
- **Fidelity.** What runs can express; paints SVG cannot; a gradient's blend space.
- **Custom painters.** What is written for a node the kit does not know, and the `leaf` override.
- **Animation.** Reading animated SVG as a clip (`ParseResult.clip`) and writing it (`svg/animate`); in full in §8.11.
- **Dropped and pasted SVG.** `unpackSvgFiles`.

### 9.4 PDF (`pdf`)

Written up: [PDF](reference/09-data-in-and-out/04-pdf.md).

- **`writePdf`.** Pages of draw commands: vector paths, shadings, images, embedded fonts, selectable text
  (`WritePdfOptions`, `PdfPage`, `PdfResult`, `RasterPixels`); fonts from `PdfFontSource`, `registryFontSource`;
  the `rasterize` hook for what PDF cannot draw; `NESTING_LIMIT`.
- **`exportRegionsPdf`.** A scene's regions as pages (`pdf/export`; `ExportRegionsPdfOptions`); as an export format,
  `registerPdfExport`, `PDF_EXPORT`, `PdfExportOptions`.
- **`skipped` and known approximations.** `PdfSkip`; a group's composite other than source-over is rasterized.

### 9.5 Raster

Written up: [Raster](reference/09-data-in-and-out/05-raster.md).

- **Packages.** `export`, `headless`, core.
- **Pixels from a scene.** `renderSceneToPixels` (§4.10) and the PNG export (`exportRegionPng`,
  `regionRenderArgs`, `PNG_EXPORT`); `rasterToPng`, `createRasterSession`, `planPixelRender`, `warmRender`; limits
  (`checkPixelRenderRect`, `pixelRenderSize`).
- **Frames of a timeline.** `renderTimelineFrames`, `timelineFrameTimes` (`TimelineFramesOptions`,
  `SteppedTimeline`).
- **From Node.** `headless` (§4.10): `renderPng`, `MAX_RESULT_BYTES`.
- **Other raster output.** `exportPagePng` (diagram-formats), `captureTarget` (labkit), `renderDebugSnapshot`.

### 9.6 Print and one-bit output (`dither`, `p-touch`)

Written up: [Print and one-bit output](reference/09-data-in-and-out/06-print-and-one-bit-output.md).

- **Dithering pixels.** `ditherPixels`: threshold, Bayer, Floyd–Steinberg, Atkinson; `protect` masks
  (`protectMask`, `protectRects`, `maskToRgba`; renderer's `idMask` from an id render).
- **Seeing the output grid live.** The `dither` effect on an output target's dot grid (`OutputGrid`, from `geom`),
  placed in device pixels by `deviceGrid` (`DitherOptions`, `DeviceGrid`, `createProtectTexture`,
  `ProtectTexture`). Whole-dot marks in the document are §3.12's quantize rule.
- **Labels.** `renderLabel`, `printLabel` over WebUSB or Web Serial (obwat's `createBrotherPrinter`,
  `NoGrantedDeviceError`, `Printers`), tapes and media (`TAPES`, `tapeForWidthMm`, `tapeNamed`, `printableBand`),
  cuts (`sliceAtCuts`); `labelRaster`, `labelGrid`, `labelRenderPlan`, `LabelGeometry`.
- **`.lbx` files.** `sceneToLbx`: objects another editor can edit; `writeLbx` (`WriteLbxOptions`, `LbxPage`,
  `LbxResult`, `LbxSkip`), `lbxConfig`, `lbxObjectsCommand`.

### 9.7 Lottie (`lottie`)

Written up: [Lottie](reference/09-data-in-and-out/07-lottie.md).

- **Reading.** `readLottie` to SVG nodes and a clip (`LottieImport`, `ReadLottieOptions`): in and out points,
  stretch, time remap as a `ClipRemap`, parenting, shape items, paints, and trims.
- **Writing.** `writeLottie`: SVG nodes and a clip that moves them, to a Lottie object (`WriteLottieOptions`).
- **The subset.** `lottieShapesOf`, and the Lottie types the writer writes (`LottieAnimation`, `LottieShapeLayer`,
  `LottieGroup`, `LottieKeyframe`, and the rest).

### 9.8 Diagram files (`diagram-formats`)

Written up: [Diagram files](reference/09-data-in-and-out/08-diagram-files.md).

- **The interchange document.** One model every format reads and writes: graph, sequence, and plot pages
  (`GraphPage`, `SequencePage`, `PlotPage`), graph-page settings (`graphPageSettingsOf`), and `requireGraphPage`.
  Native as `DIAGRAM_JSON`, version 3, with upgrades from 1 and 2.
- **Formats.** Draw-style XML, Mermaid (flowcharts, sequence, charts, and its other kinds), Graphviz DOT;
  `detectFormat`, `readDocument`, `DIAGRAM_FORMATS`, `formatFits`.
- **A document on a scene.** `documentSpecs`, `addDocumentScene`, `documentFromScene`, `pageSpecs`; page templates
  (`PAGE_TEMPLATES`, `addTemplatePage`).
- **Pages out.** SVG, PNG, PDF (`pageSvgNodes`, `exportPageSvg`, `exportPagesPdf`).

### 9.9 Recorded input (`replay`)

Written up: [Recorded input](reference/09-data-in-and-out/09-recorded-input.md).

- **Recording input, not edits.** Pointer, wheel, and key events with a baseline of the scene, camera, and active
  tool: `createInputRecorder`, `Recording`, `RecordingBaseline`, `RecordedEvent`, and the `MOD_*` modifier bits.
- **Profiles.** `gesture-only`, `full`, `events-only`.
- **Saving.** `serializeRecording` and `deserializeRecording`, gzipped or plain JSON (`RECORDING_EXTENSION`).
- **Replaying.** `replayRecording`, at recorded pace or a frame per event; on a stop it releases every press and
  key it still holds.
- **A session on a canvas.** `createRecordingSession`, `createRecordingContribution` (`./canvas`, the
  `recording` dep, `REPLAY_RECORD_ID` and `REPLAY_PLAY_ID`).

---

## 10. Other spaces

The same scene graph and dispatcher under a different geometry or a different model.

### 10.1 3D (`kernel3d`, `geom/3d`)

Written up: [3D](reference/10-other-spaces/01-3d.md).

- **Packages.** kernel3d takes `core` and `editing` as peers; its math is in `geom/3d`.
- **It hosts a renderer.** The app brings its own; the kernel hands it poses.
- **`Pose3` in core's scene.** Position, quaternion, scale; `POSE3_COMPOSITION`, `pose3`, `poseMatrix`,
  `UNIT_CUBE`, `aabbOfPose`.
- **The trick.** The dispatcher still hands actions two numbers; each dep builds a ray from the camera it
  closes over (`World3d`, a `viewport` thunk; `rayThroughScreenPoint`, `projectPoint`).
- **What carries over.** Tools, selection, ops, undo, the select tool, and snapping's resolver and source
  contract (3D takes `SnapSource<Vec3>` sources; a gesture's 2D `sources` are not asked).
- **What does not.** `ViewApi` has no orientation: the `camera3d` dep (`createCameraDep`).
- **The camera.** `createCamera`, orbit limits, `camera.orbit`, `camera.pan`, `camera.dolly`, `camera.pinchDolly`,
  `camera.home`, `createCameraRigContribution`, `createCameraRigActions`, the orbit tool; the camera math
  (`orbitBy`, `dollyBy`, `panBy`, `clampCamera`); `kernel3dKitSettingsSchema`'s orbit and dolly rates.
- **Picking.** `createPickNearest`, `createNodeAtPoint3dDep`, `screenBoxOf`.
- **Inserting.** `createInsert3dDep`.
- **Moving along an axis.** `createAxisMove` and its handles (`axisHandles`, `axisHandleAt`).
- **Snapping.** `createSnap3dDep`, `groundGridSource`, `boxSnapSource`, `alignPlaneSource`; snaps that land exactly.
- **Depth a screen rectangle does not name.** Marquee in 3D (`createAreaSelect3dDep`).
- **Containers and the bounds seam.**
- **Aims.** `aimOf3d`, `aimSpace3d`, `cameraOfAim3d`.
- **Lines.** The screen-space line pass (`createLinePass`, `packLines`); log depth (`LOG_DEPTH_GLSL`).
- **Up.** A world's up axis, read by every dep.
- **Tools.** `KERNEL3D_TOOLS`, `useKernel3dTools`.
- **In a lab.** labkit's `orbit` capability.

### 10.2 Scales and charts (`scale`, `plot`)

Written up: [Scales and charts](reference/10-other-spaces/02-scales-and-charts.md).

- **Scales.** Values onto a range and back: linear, log, power, warped, time, band, ordinal, polar
  (`ContinuousScaleFactory`).
- **Ticks.** What an axis marks and how it reads; `spacedTicks`, `stepTicks`, `niceDomain`, `formatTick`,
  `formatNumber`, `formatInstant`.
- **Marks.** `PlotMark`: a key, a box, and data the kit's painters draw, with its datum (`barMark`,
  `lineMark`, `areaMark`, `pointMark`, `arcMark`, and the rest); `axisMarks`, `axisTicks`, `chartTitle`.
- **A chart is a node.** A group holding its spec, with its marks as plain nodes under it, rebuilt by
  `replacePlotData` (not derived nodes); `plotRootContaining`, `plotRootsIn`.
- **Chart specs.** `PlotData` by kind: xychart, gantt, timeline, pie, quadrant, journey, gitgraph, sankey,
  packet, radar; the schema layer (`plotSchemaOf`, `PlotTable`, `PlotColumn`) and pure spec edits.
- **Compiling and replacing.** `plotSpecs`, `compilePlot`, `markSpecs`, `replacePlotData`.
- **Editing by dragging marks.** `createPlotEditingContribution`, `plot.editValue`, `plot.grabHandle`, the
  handle layer and `PlotFrame`; text edits folded into the spec (`plot.editTextAt`, `usePlotTextEdit`).
- **Themes.** `PlotTheme`, `plotThemeFrom`, `PLOT_THEME`, `seriesColor`.
- **Drawing one.** `PlotView`.

### 10.3 Diagrams (`diagram`, `diagram-elk`)

Written up: [Diagrams](reference/10-other-spaces/03-diagrams.md).

- **Participants.** Any node carrying the `DiagramNode` trait; `sceneParticipants`; `withDiagramRegistry`, which
  saved diagrams need, and `DIAGRAM_PASS_ORDER`.
- **Ports.** Compass defaults, sites, labels, types; `portsOf`.
- **Edges are derived nodes.** Geometry from the two ends; rerouting as either moves.
- **Bodies.** `buildBody`: outlines and rows as ordinary nodes; `registerOutline`, `registerDiagramShape`,
  `footprintNode`, `diagramResizable`.
- **Connecting.** The ports contribution, the connector tool, connecting to a body, `canConnect`, and
  refusing a drop with a reason.
- **Editing edges.** Reconnecting an end, waypoints and route handles, routing around shapes, line jumps.
- **Labels.** Edge labels, and labels that dodge.
- **Structure.** Clusters, containers and pools, reordering members, connectors between pages.
- **Stencils and palettes.** Dropping items from a palette.
- **Diagram types and themes.**
- **`DiagramView`.** A data-driven diagram component; `diagramScene` and `DiagramData` build one without React.
- **Tools.** `DIAGRAM_TOOLS`, `useDiagramTools`.
- **Layout.** Built-in layout plans (`diagram/layout`, `LayoutPlanner`, `buildGraph`), live layout
  (`useLiveLayout`), and ELK (`diagram-elk`); `LayoutFrame` and `createSolidFrame` place a layout in 3D.
- **Sequence diagrams.**
- **Effect charts** (`diagram/effect`, `diagram/effect-audio`).
- **Overlays and hover.**

---

## 11. App chrome

The UI an app puts around its canvases. Behavior is written once, headless, and drawn twice: in the DOM
(`ui`) and on a canvas (`hud`).

### 11.1 The UI kit (`ui`)

Written up: [The UI kit](reference/11-app-chrome/01-the-ui-kit.md).

- **Shared systems.**
    - Appearance props: `stance`, `grade`, `emphasis`, `tint` (`useAppearance`); `variant` is drawing only.
    - Motifs: the geometry of a titled frame (`MotifFrame`, `motifs.*`).
    - Sizing: control size, theme density, and panel spacing as separate axes.
    - Holds: disabled and read-only, with reasons (`Disabled`, `ReadOnly`, `useControlAccess`, `holdScope`).
    - Control size: `ControlSizeScope`.
    - Fields: a name, description, and error wired to a control (`Field`, `useFieldControl`).
    - The edit protocol: `onInput`, `onChange`, `onCancel`, so one edit is one undo step (`EditCallbacks`,
      `useActionEdit`).
    - Focus: roving tab index (`selectionRoving`, `tilingRoving`), focus scopes (`createDomFocusScope`), row
      navigation (`FocusRow`, `heirOf`).
    - Portals: overlays contained to a host (`OverlayPortalProvider`).
    - Locale: `I18nProvider`, numbers in the user's locale.
    - Labels that shorten to fit (`FitLabel`).
    - Drag and drop: reorder lists, tree drop targets (`TreeDropTarget`), `DragGhost`, `DragGrip`.
    - Kit settings: `uiKitSettingsSchema` (§12.3).
- **Component families.**
    - Buttons and toggles.
    - Text and number inputs, sliders, and jogs.
    - Lists, trees, grids, and the layer list.
    - Bars, docks, sidebars, tabs, floating panels, and resize handles.
    - Tool palettes, tool rails, and tool option bars.
    - Settings surfaces: `PrefsForm`, `PrefsDialog`, `PrefsBar`, `PropertyPanel`, `ActionBar`,
      `CommandPalette` (§12.4).
    - Overlays: dialogs, popovers, tooltips, toasts, callouts.
    - Menus: context menus, the menu bar, menu buttons, shortcut sheets, keycaps.
    - Color and paint editors: color fields, gradient and mesh editors, swatches, pattern pickers.
    - Curves, data, and time: curve and band editors, timelines, plots, rulers, transports.
    - Text display: code, inline markdown, badges, icons, text along a curve (`Along`, `CurvedLabel`).
    - Readouts: `StatRow`, `FpsMeter`, `QuantityText`, `LiveQuantity`, `Powerline`.
- **Rules.** Compose with slots before adding a control; prop names follow the DOM; drags are actions on a
  dispatcher (the kit's own reorder lists and `ResizeHandle` still run their own pointer sessions).
- **Panels are resizable.** `ResizeHandle` clamps; the caller keeps the size across reloads, as `PrefsForm`'s
  `railWidth` does.

### 11.2 Headless behavior (`ui-input`, `ui-logic`)

Written up: [Headless behavior](reference/11-app-chrome/02-headless-behavior.md).

- **What a key or pointer does to a control, as pure functions** (`ui-input`): list and tree roving,
  typeahead, arrow steps, sliders and windowed tracks (`Span`), reorder and drop gaps, edge scroll, wheel pixels
  (`wheelPixels`), presses, hold-to-repeat, selection models, grids, tab order (`tabSort`, `tabStep`),
  directional focus, and how a text edit ends (`editEnd`, `imeKey`).
- **Parameter sweeps** (`ui-input`). `Sweep`, `rangeSweep`, `valuesSweep`, `framesSweep`, `sweepUntil`.
- **The measure and draw contract** (`ui-logic`). `HeadlessComponent`: `measure` shared across targets,
  `draw` per target; `MeasureEnv` and the `env*` token helpers; the measured button, row list, and menu panel
  (`measureButton`, `measureRowList`, `measureMenuPanel`).
- **Focus scopes.** `FocusScope`, shared by a DOM component and a canvas-drawn widget.
- **Holds and control size.** `nestHold`, `controlAccess`, `Hold`, `NO_HOLD`, `ControlSize`,
  `resolveControlSize`.
- **Cuts.** Group dividers in a list, named by row.

### 11.3 Themes (`theme`)

Written up: [Themes](reference/11-app-chrome/03-themes.md).

- **Tokens.** `--wzl-*` custom properties and a parallel TypeScript record; `TOKEN_MANIFEST`, `TokenName`,
  `THEMES`, `BAKED_THEMES`.
- **Axes.** Mode and density, the built-in theme's axes, each an attribute that cascades; a theme can declare
  more (`themeAxes`). `theme` and `variant` are reserved and cannot name an axis.
- **Defining a theme.** `defineTheme`, pins, `extends`; `resolveTheme`, `applyTheme` (`ApplyThemeOptions`).
- **Reaching the canvas.** `ThemeProvider` publishes the resolved record, so canvas and WebGL never read
  computed styles; `useTheme`, `useTints`, `useColorCss`; `tokenPx`, `resolveCurrentColor`, `colorAt`.
- **The appearance vocabulary.** Stances, grades, emphases, and stance slots (`STANCE_SLOTS`, `GRADE_TOKENS`).
- **Override hooks.** Properties kit CSS reads with a fallback: the `TOKEN_MANIFEST` entries marked `hook`.
- **Blending between modes.** `blendTheme`.
- **A theme as a prefs schema.** `themePrefsSchema`, `themeFromPrefs`.
- **The engine.** Seeds, ramps, and scales (`derive`, `bake`, `bakeChain`, `lightnessRamp`); DTCG in and out
  (`fromDtcg`, `toDtcg`).
- **Desktop themes.** Win9x and Platinum (with `classicMacTheme`).
- **Numbers.** Tabular figures where a face has none.

### 11.4 Icons (`icons`, `icons-plugin`)

Written up: [Icons](reference/11-app-chrome/04-icons.md).

- **Namespaced names.** `IconRef`, one owner per namespace (`IconNamespaceClaimedError`); `qualify`,
  `splitIconRef`, `toIconRef`, `scopedIcon`.
- **Specs with marks.** A subject glyph and a corner mark (`toIconSpec`, `iconParts`, `markLayers`,
  `ICON_SLOTS`).
- **The registry.** Tables, overrides, lazy variants, on the `Reflection` surface; `IconRegistryProvider`,
  `IconRegistryScope`, `useIconRegistry`, `useIconGlyph`, `useIconVariant`; `WeaselProvider`'s `icons` and
  `iconVariants`.
- **Shipping only what a build names.** The build plugin (`WeaselIconsOptions`, `collectIconRefs`) and
  `virtual:weasel-icons`.
- **Drawing a glyph.** The drawing rules.

### 11.5 Menus (`menu`)

Written up: [Menus](reference/11-app-chrome/05-menus.md).

- **A headless model.** Entries (items, separators, submenus, and value rows edited in place; `isRow`,
  `isChoosable`, `entriesAt`), a controller (`createMenuController`, held values, `setEntries`), placement
  (`placeMenu`, `placeMenuUnder`, `placeSubmenu`, right to left), keys (`keyStep`), typeahead, access letters,
  links (`withLinks`), dismissal (`attachMenuDismiss`), and the submenu grace triangle.
- **A menu holds no code, one layer up.** An entry's `run` and `set` are closures; the menus an app declares are
  data: rows name registered actions, and a menu is a prefs group drawn as a menu (§12.4).
- **Two renderers.** The DOM's and the HUD's.

### 11.6 Widgets on the canvas (`hud`)

Written up: [Widgets on the canvas](reference/11-app-chrome/06-widgets-on-the-canvas.md).

- **A HUD.** An ordered set of WebGL-drawn widgets in one screen-space render layer, installed as one claimed
  contribution (`createHud`, `attachHud`, `createHudContribution`, `HudHost`, `HUD_AFFORDANCE_KIND`) and hit
  ahead of the tool, its hit `exclusive` and `floats`.
- **Widgets.** Rect, text, image, label, button, list, and window; their claims (`DEFAULT_WIDGET_CLAIMS`,
  `claimsOf`), focus and tab order (a `Hud` is a `FocusScope`; `isFocusable`), window metrics and resize zones
  (`DEFAULT_WINDOW_METRICS`, `cursorForZone`).
- **Drawing without a HUD.** `hudButton`, `hudItemList`, `hudMeasureEnv`; `glyphCommands`, `iconCommands`,
  `boxShadowCommands`, `textWidth`; the default font (`DEFAULT_FONT_FAMILY`, `registerDefaultFont`).
- **Accessibility.** A hidden DOM mirror, and `HudTextInput` so an input method can compose into a HUD edit.
- **Menus and a loupe on the canvas.** `attachMenuHost`, `createMenuWidget`; `createLoupe`.
- **In React.** `useHud`, `useHudContribution`, `useLoupe`, `loupePrefsSchema`, `loupeControlsSchema`,
  `useThemeUiFont`, `uiFontFamily`.
- **HUD or DOM text.** Where each is cheaper, from the perf suite's measurements.

### 11.7 Components bound to a scene (`ui-canvas`)

Written up: [Components bound to a scene](reference/11-app-chrome/07-components-bound-to-a-scene.md).

- **Bound to a canvas, not always a scene.** Several read plain props, a dep, or another package's model rather
  than a `Scene`. **Packages.** `ui-canvas`, which needs `guides` as a required peer.
- **`SelectionPanel`.** The inspector over the selection, with mixed values (`nodeValueAt`, `sharedNodeValue`,
  `AnyNode`) and unit scopes.
- **`LastOperationPanel`.** (§6.16) Reads the actions tree's store.
- **Layer lists.** `useSceneLayerList`, props for ui's `<LayerList>`; `ANNOTATION_LAYER_ROW`,
  `SceneLayerListAnnotations`.
- **Gradient handles, rulers, anchors, and character options.** `SceneGradientHandles`, `PaintedNodeData`;
  `Rulers` over guides' model; `AnchorFields`, `HandleCoords` over the `editAnchors` dep; `CharacterOptions`,
  `CHARACTER_OPTIONS`, `useCharacterChrome`.
- **The plot data panel.** `PlotDataPanel`, `PlotTableView`.
- **`kitIcons`.** Every kit icon table at once, from the `./kit-icons` subpath only.

### 11.8 The loupe (`loupe`)

Written up: [The loupe](reference/11-app-chrome/08-the-loupe.md).

- **A magnifier's model with no surface.** Aim, factor, re-rendered content or actual pixels, over a
  `LoupeSurface`. Aim modes (`LoupeAimMode`: `follow`, `pinned`, `glass`), pins (`pinAt`, `holdPin`), `sourceAt`.
  Its own code imports no React and no core; §1.2 marks it React through `routing`'s root.
- **Zoom and geometry.** `LOUPE_FACTOR_MIN`, `LOUPE_FACTOR_MAX`, `LOUPE_FACTOR_STOPS`, `nearestStopIndex`,
  `LOUPE_WHEEL_RATE`; `loupeExtent`, `loupeInnerView`, `loupeSourcePoint`, `placeBand`, `sourceRegion`; the reticle
  (`centerOf`, `boxAround`, `patchAt`, `rimReach`, `outlinesOverlap`, `leaderBetween`).
- **Actions.** `loupe.aim`, `.leave`, `.peek`, `.magnify`, `.pick`, `.toggle`, `.copy` (`createLoupeActions` and
  its siblings).
- **Painters live with surfaces.** The HUD's (`createLoupe`, `LoupeOptions`, `LoupeHandle`, §11.6) and labkit's
  lite lens on the model; labkit's full lens overlay takes only the reticle geometry and zoom stops.
- **Sampling.** `createSampler` over pixel sources (`createCanvasSource` and its `capture()`/`retain()` rule,
  `canvasPixelSource`, `compositeOver`); the eyedropper model. Draw's eyedropper is editing's tool over core's
  `colorAt` dep, not this sampler.

---

## 12. Settings

One kind of schema describes every setting in weasel.

### 12.1 Schemas (`prefs-schema`)

Written up: [Schemas](reference/12-settings/01-schemas.md).

- **Leaves.** `pref` builders that return plain literals (`group`, `section`, `number`, `boolean`, `string`,
  `color`, `quantity`, `enum`, `ramp`, `action`, `actions`, `label`, `separator`); the other built-in kinds (paint,
  object, list, map, union, field, alias) are written as literals. A quantity keeps the unit it was given in.
  Custom kinds, declared in `PrefHostKinds` (`isBuiltinPref`, `PREF_KINDS`), and `registerPrefKind`, which says how one
  behaves.
- **What a leaf carries.** Name, description, default, tags, units, ranges (`endless`, `minAt`/`maxAt`,
  `infinity`), icon, pairing, `auto`, `encoding`, `clearable`, `absentIsDefault`, `readout`, `stops`, `scale`,
  `measure`, `meta`, and hints for drawing it; `prefDisplayBounds`, `PX_UNIT`.
- **Groups and sections.** A group's key is a path segment; a section's is not; `as` (page, tab, panel,
  section, fragment, bar, menu); `admits`, `overflow`, `lead`, `motif`, `resettable`.
- **Paths and value types.** Type-level paths derived from a schema; `prefSectionPath`.
- **Conditions are data.** `showIf`, `enableIf`, `activeIf`, tests and combinators, `from: 'item' | 'group'`
  (`PREF_CONDITION_FIELDS`, `resolvePrefGroupConditions`); status (`prefJudge`, `prefReader`, `prefStatusAt`, `prefOwnerAt`,
  `applyPrefConditions`, `applyPrefEntryConditions`, `PREF_ENTRY`).
- **Action leaves.** A leaf that holds no value and fires a registered action, or runs its own `run`; `action`
  wins when both are set.
- **Scoped prefs.** A value kept separately per option of a selector setting (`PrefScope`: `$by`, `$in`;
  `PREF_ELSE`, `defaultScope`).
- **Units.** `prefUnit`, linear and function units.
- **Repair.** Fitting a stored value back to its leaf; `VERSION_RECORD`.
- **Params.** A lighter JSON-only format for a library's tunables (`ParamSpec`, `ParamGroup`, `paramDefault`,
  `paramDefaults`); `PresetDescription`.

### 12.2 Stores (`prefs`)

Written up: [Stores](reference/12-settings/02-stores.md).

- **Opening a store.** `openPrefs`, `openPrefsSync`; one record per leaf, over a storage adapter; its members
  beyond reading and writing (`scope`, `scopes`, `writable`, `closed`, `read`, `whenRead`, `flush`, `close`).
- **Reading and writing.** `get`, `set`, `values`, `unset`, `isSet`, `stored`; reads repair and never write the
  repair back.
- **Migrations.** Records stamped with a version and migrated one by one.
- **Auto and reset.** `AUTO`, `resetPlan`; one meaning on every surface. On a store: `auto`, `isAuto`, `setAuto`,
  `reset`, `isAtReset`. Over a schema: `prefCanAuto`, `prefStartsAuto`, `prefAutoValue`, `prefResetOf`,
  `prefStoredReset`, `prefIsAtReset`, `prefResets`, `prefNodeAt`, `resetPlans`, `readingIsAtReset`.
- **Sources.** `PrefsSource`: where a params surface reads and writes, made by `createValuesSource` (a values map,
  which a store connects to through its options), `createRecordSource`, and `createSelectionSource`; the reset
  policy (`resetReader`, `sourceResetPlan`, `sourceIsAtReset`, `sourceLeafIsAtReset`, `sourceRootAt`, `writeResetPlan`),
  `sharedReading`, `FREE_LEAF_STATUS`.
- **Scopes and weights.** Blending between options (`createWeightAxes`, `PREF_BLENDS`, `PrefBlend`,
  `checkPrefScopes`); unit scopes (`unitScopedPrefUnit`, `prefLeafInUnitScopes`).
- **Schema helpers.** `mergePrefGroups`, `orderPrefGroup`, `resolveOrder`, `prefTabRuns`, `pairRuns`,
  `PREF_KIND_TRAITS`, `namedPrefType`, `createAliasTargets`, `checkPrefCondition`, `checkPrefConditions`.
- **React.** `usePref`, `usePrefGroup`, `usePrefsState`, `usePrefToggle`, `usePrefChoice`, `usePrefsStore`;
  `KitSettingsFromPrefs`.
- **As CSS.** `prefsCss` and `virtual:weasel-prefs.css` (`weaselPrefsCss`); `prefsCssAttributes`,
  `createDefaultsSource`, `kitSettingsCssOptions`.
- **Tags.**

### 12.3 Kit settings (`react`) { .react }

Written up: [Kit settings](reference/12-settings/03-kit-settings.md).

- **Packages.** `react` (the store, provider, and hooks), `routing` (the `gestures` area), `core` (the `targets`
  and `view` areas, the `kitSettings` dep), and `prefs` (`kitSettingsCssOptions`, `KitSettingsFromPrefs`).
- **Values every component reads.** Timings, radii, and target sizes (`KitSettings`, `useKitSetting`,
  `useKitSettings`); `KitSettingsProvider`, `createKitSettingsStore`, `NO_KIT_SETTINGS`, `KitTargetSettings`;
  the store and path types (`KitSettingsStore`, `WritableKitSettingsStore`, `KitSettingsOverrides`,
  `KitSettingPath`, `KitSettingAt`, `KitSettingLeaf`).
- **Each package adds its own area.** `coreKitSettingsSchema`, `gestureKitSettingsSchema`, `uiKitSettingsSchema`
  (`@weasel-js/ui/kit-settings`), `pathToolsKitSettingsSchema`, `rigKitSettingsSchema`,
  `kernel3dKitSettingsSchema`, `labkitKitSettingsSchema`; each area's types (`CoreKitTargetSettings`,
  `ViewKitSettings`, `GestureKitSettings`, `PathToolsKitTargetSettings`, `RigKitTargetSettings`,
  `Orbit3dKitSettings`, `LoupeKitSettings`) and constants (`DEFAULT_KEYMAP_UNBOUND`, `HISTORY_COALESCE_MS`).
  Composed with `mergePrefGroups`.
- **From prefs.** `KitSettingsFromPrefs`.

### 12.4 One schema, every surface

Written up: [One schema, every surface](reference/12-settings/04-one-schema-every-surface.md).

- **What every surface shares.** A source (the `PrefsSource` component, `usePrefsSource`, `useValuesSource`,
  `useSelectionSource`), leaf renderers (`LeafRenderer`, `LeafContext`, `PrefControl`, `renderPrefControl`), and
  per-surface policy for when a control writes and which control a leaf gets (`ParamsSurface`, `LiveControl`,
  `PARAMS_SETTLES`, `PARAMS_TEXT_WAIT_MS`, `PARAMS_CONTROLS`, `PARAMS_ENUM_PLACES`, `useParamsPolicy`,
  `withCommitPolicy`, `withDrafts`, `withSurfaceControl`, `withRowControl`, `enumControlAt`).
- **App preferences.** `PrefsForm`, `PrefsDialog`, `PrefsPane`, `PrefsRail`, `prefRailItems`.
- **Action params and the last operation.** (§5.3, §6.16) `LastOperationPanel`; `useActionSettings`,
  `ActionSettingsPopover`, and `CommandPalette`'s settings dialog.
- **Tool options.** The options bar (`ToolOptionsBar`, `ActiveToolOptionsBar`).
- **Node properties.** `SelectionPanel`, the schema-driven inspector on ui's `PanelCells`; `PropertyPanel` is a
  titled container for `children` and takes no schema.
- **Menus and bars.** Groups drawn `as: 'menu'` and `as: 'bar'` (`PrefsBar`, `BarMenu`).
- **Lab controls.** labkit's `ControlPanel` (§13.2); `resolveConfigSchema`, `f.prefs`, `f.params`,
  `prefsFromConfig`, `createLabConfigSource`.
- **Themes.** (§11.3)
- **Feature settings.** A feature's schema mounted in the app's (`pageGridSchema`, `rulersSchema`,
  `pathEditAidsSchema`; `usePageGrid`, `useEditorRulers`, `pathEditAidsVisibility`, `PATH_EDIT_AID_CHROME_IDS`).
- **Shared label styles.** `--wzl-params-label-*` and `--wzl-params-text-size`; `--wzl-prefs-rail-width`,
  `--wzl-prefs-column-width`.

### 12.5 Editing a schema (`prefs-editor`)

Written up: [Editing a schema](reference/12-settings/05-editing-a-schema.md).

- **Packages.** The model is `prefs`'s `@weasel-js/prefs/edit`; the editor is `prefs-editor`.
- **The edit model.** Tree and leaf edits, printing, and diffing, with no React (`prefs/edit`). Tree paths are
  not value paths.
- **Asset sets.** `AssetSet`, `SchemaAsset`, `LayoutAsset` (pointers into a dialog), `ActionsAsset`,
  `BundlesAsset` (feature presets, exported as `weasel-bundles/1`); `assetSetCodec`, `editAsset`.
- **Documents and drafts.** `DocumentCodec`, `draftChangedAssets`, `trackOrigins`, `createFolds`; submitting
  (`SubmitChanges`, `SubmitAssets`, `SentAsset`, `taken`).
- **Actions.** `actionCatalog`, `fileActions`, `EditorAction`.
- **The editor.** `PrefSchemaEditor`, `PrefConditionEditor` (with `prefConditionFlow`), `AssetEditor`; its own
  settings (`PREF_SCHEMA_EDITOR_PREFS`).

---

## 13. App frames

### 13.1 The editor frame (`editor`)

Written up: [The editor frame](reference/13-app-frames/01-the-editor-frame.md).

- **`EditorShell`.** The kit's providers, the context-menu host, a shortcut sheet (fed by `PublishEditorTools`,
  `usePublishEditorTools`), the menu bar, a topbar, devtools mounting (`ShellDevtools`, the `devtools` prop);
  `EDITOR_PREFS_KEY`, `EditorCommandOptions`, `useHoldContentUnderChrome`.
- **Command keys before any canvas is pressed.** `useEditorKeys`, `EDITOR_ACTIONS`.
- **Menus.** `editorMenuBar`, `menu`, `menuRun`, `EDITOR_MENU_TITLES`, menu contributions, context menus (§5.21).
- **Preferences.** `useEditorPrefs`, `useOpenPrefs`, `EditorPrefsDialog`.
- **Sessions.** `useSessionPersistence`, `useAutosave`, session records (`openSessionRecords`, `savedAtOf`,
  `readStored`, `writeSession`, `sessionSaveReporter`), snapshot revival, unreadable entries kept aside
  (`isUnreadableKey`); the order a save writes the scene and its undo stack in. (§9.1)
- **Files.** New, open, and save commands (`useNewCommand`, `useOpenCommand`, `useSaveCommand`, `FILE_KEYS`);
  download and pick (`downloadExport`); warnings (`describeFileWarnings`, `reportFileWarnings`, `FileDeed`).
- **Clipboard.** `useDocClipboard`, `DOC_CLIPBOARD_ACTIONS`, `DOC_CLIPBOARD_KEYS`; `describePasteOmissions`,
  `reportPasteOmissions`.
- **Pages.** `usePages`, page fit, page settle (`PAGE_SETTLE_MS`), the paper layer, the page grid, the page strip,
  page commands (`usePageCommands`, `usePageSetupCommand`, `PAGE_COMMANDS`, `pageCommandsFor`, `pageMenuFor`,
  `pageTabMenusFor`), paper sizes (`papersFor`, `paperSetupOf`, `paperKeyOf`, `isPaperKey`).
- **Rulers and snapping.** `useEditorRulers` (its `toggle`, and snap sources with `usePageGrid`); `SNAPPING_KEY`.
  The snapping command itself is the app's (draw's `view.snapping`).
- **Text.** `TextEditDepPublisher`, `useMachineFontOutlines`.

### 13.2 Labs (`labkit`)

Written up: [Labs](reference/13-app-frames/02-labs.md).

- **A lab, an instrument, a trial.** A page where parameters change and something redraws; `defineInstrument`
  and `<Lab>` (its `opening`, `clock`, `over`, `configRules`, `renderers`, `menus`, `contextMenus`, `labChrome`,
  `sidebar="float"`, `header`, `marks`).
- **Config and the control panel.** `f.schema`, groups and sections, paths, `setConfig`, auto fields
  (`reportAuto`), `ControlPanel`, `ControlMatrix`, `inDialog`; `useTrialConfigChange`, `onConfigChange`,
  `migrateConfig`, `serialize`/`deserialize`, `RenderContext.showConfig`.
- **Capabilities.** `canvas`, `stage`, `orbit`, `layers`, `annotations`, `dragDrop`, `undo`, `job`, `clock`,
  `tools`, and `chrome`. Rulers are not a capability but an option of `canvas`, `stage`, or `<TrialSceneCanvas>`.
- **Undo.** Every control edit a step; a burst one step; `useTrialHistory` for state outside the trial;
  `trialHistoryOf`, `draftState`, `useUndoKeys`, `TRANSIENT_BUILTINS`.
- **Persistence.** `storageKey`, storage adapters (`@weasel-js/storage`'s, re-exported; labkit's own
  `labIndexedDbAdapter`, and a default falling back to localStorage with a warning), `usePersistedState`,
  snapshots, clone and reset.
- **Pages.** `<Lab pages>` and `labRoutes`.
- **Links.** `/link`: `packLink`, `unpackLink`, `hashLink`, `useHashLink`.
- **Presenting.** `present`, `seed`, `usePresentation`, the transport, `postMessage` control, and stills.
- **Camera gestures.** What a lab's cameras take and what reaches the page.
- **Annotations.** Marks on an instrument's picture: targets, staleness, statuses, storage, export.
- **A scene in a trial.** `<TrialSceneCanvas>`, `useTrialScene`, tools, modes, and undo handed to the scene.
- **Chrome.** Regions, contributions, `suppress` and `hide`, color mode per trial; sidebar undocking
  (`undockPanel`, `dockPanel`); `/overview`'s `TrialOverview`.
- **The loupe and eyedropper.** `labkitKitSettingsSchema` (`loupe.wheelRate`).
- **Theming.**
- **Without the runtime, and driving your own renderer.** `LabShell`, `Workspace`, `TileGrip`, `Lightbox`,
  `SingletonExperimentProvider`, `<Persistence>`, `useTrialState`; `/surface`, `/job` (`useJob`), `/primitives`
  (`Split`, `JobProgress`, `PersistedFloatingPanel`).
- **Devtools in a lab.**

### 13.3 The component workshop (`forge`)

Written up: [The component workshop](reference/13-app-frames/03-the-component-workshop.md).

- **Stories as trials.** Forge's own story format (`meta`, `story`, `MetaSpec`, `StorySpec`), or Component
  Story Format files read through stand-ins (`/preview-api`'s `useArgs`, `/play`'s `expect`, the
  `storybookShims` aliasing), each rendered as a labkit trial.
- **The index.** Read from source without running it; prop controls from types (`api`, `typedoc` plugin
  options); the `watchProbe` and `watchRecovery` Vite plugins.
- **Where a story renders.** A host element with its own theme and portals, or, for a story that declares
  `isolate`, an iframe of `/frame.html`. Routes: `storyHref`, `parseRoute`, `knobsToParams`.
- **Config modules, knobs in the URL, timelines, the loupe.** Shell config globals (`GlobalDeclaration`,
  `FOLLOW_APP`, pins under `$globals`); `FrameSetup.icons`; `ShellConfig`'s `labTheme`, `useLabTheme`, `trialTheme`, `pages`, `path`,
  `loupe.modeGlobal`.
- **Index pages, galleries, and labs.**
- **Capture.** The Pixels endpoint (`<base>__forge/capture`) and its limits.
- **Story tests.** Every story as a browser test (`forgeTest`; `runStory`, `loadStories`, `runAxe`), run in
  `npm test` and CI as the `forge-stories` project.
- **The CLI.** `weaselforge dev`, `weaselforge build`.

---

## 14. Tooling

### 14.1 Devtools (`devtools`)

Written up: [Devtools](reference/14-tooling/01-devtools.md).

- **The hook.** What a page publishes once a canvas takes the `devtools` contribution; `DevtoolsLabel` and the
  `inspection` dep (core). The `/mount` entry: `lazyDevtools`, `DEV_DEVTOOLS`, `devtoolsOff`, `ShellDevtools`,
  `shellDevtools`.
- **Transports and the protocol.** In-page, the window transport (a page and the extension's content script in
  the same window), and the browser extension; `DEVTOOLS_PROTOCOL`, `DEVTOOLS_ENVELOPE`, the `highlight` request,
  overrides from several panels merged per flag; the serializer (`serialize`, `escapeKey`, `unescapeKey`,
  `serializedNumber`). The client: `connectDevtools`, `createDevtoolsClient`, `followTrace`, `followHistory`.
- **The panel.** Scene tree, state, registry, history, dispatch trace, and frame stats; the toolkit views
  (`useToolReflection`, `ToolTable`, `ActionTable`, `RouteTable`, `ConflictTable`, `ResolutionView`,
  `RegistryBrowser`, `GestureRoute`).
- **In production.** What records only while a panel is connected: in a production build the trace and history
  rings; in development they always record. The coordinate trace starts when a panel first follows a canvas, in
  any build.

### 14.2 Traces

Written up: [Traces](reference/14-tooling/02-traces.md).

- **Packages.** `routing` (the dispatch trace and `TraceRing`), `core` (the coordinate trace), `devtools` and
  `history` (history steps).
- **The dispatch trace.** A record per input that starts a gesture (no hovers, no continuations), kept in a dev
  build or while watched; a drag handed on records the press again. `TraceRing`, `createTraceRing`,
  `DispatchTrace`, `createDispatchTrace`, the `dispatchTrace` dep, `setLive`/`live`; `TraceLogEntry`,
  `ModeSwitchLogEntry`, `recordModeSwitch`; the record (`DispatchRecord`, `DispatchRecordInput`,
  `RecordCandidate`, `DroppedCandidate`, `RankedCandidate`, `PlacedBy`, `WalkStep`, `SpecificityPart`).
  The fallthrough diagram is devtools' own view. Predicting a press at the pointer.
- **The coordinate trace.** `CoordTraceEntry`, `traceConversion`, `CanvasInspection.coords`, the `inspection` dep.
- **History steps.** Recorded by devtools' page side from `History.observe` (`HistoryStep`) into a `TraceRing`:
  `DevtoolsHistoryRecord`, `DevtoolsHistoryOp`, `DevtoolsHistorySlice`, `DevtoolsTraceSlice`.

### 14.3 Debugging aids

Written up: [Debugging aids](reference/14-tooling/03-debugging-aids.md).

- **The debug overlay.** (§4.13) The dev HUDs (`cursorCoordsHud`, `pickHud`, `modalityHud`; `CursorCoordsHud`,
  `PickHud`); laying flags over a canvas's own (`setDebugOverride`, `debug()` on the `inspection` dep).
- **Recorded input.** (§9.9)
- **Is it stale.** Checking an edit on disk, in the dev server's transform, and in pre-bundled copies; a stale
  client is what is left when all three agree.
- **Which build a page runs.** `VERSION`; development-only diagnostics (`isDev`).
- **Console tracing.** `dlog` namespaces, the `weasel.debug` and `weaseldraw.debug` keys.

### 14.4 Testing

Written up: [Testing](reference/14-tooling/04-testing.md).

- **Test seams.** Published: `core/test-seams` and the `test-seams` subpaths of `editing`, `font`,
  `paint-kinds`, `react`, `renderer`, `stroke`, and `text`; `routing/testing/registerAction` (`RegisterAction`,
  `RegisterActions`). In-repo only (an alias in `scripts/vite-aliases.ts`, published by no package):
  `@weasel-js/<pkg>/testing/*`, such as core's `BareCanvas`, `canvasPixels`, `matchMedia` and react's
  `renderSettled`, `giveKeys`, `leakProbe`.
- **The test hook.** `window.__weaselTest`, `WeaselTestHook`, probes, `<SceneCanvas testHook>`.
- **Renderer recorders.** (§4.2) `renderer/testing/glRecorder`, `renderer/testing/vertexUploads`.
- **Browser tests.** What needs a real browser and what runs in jsdom.
- **Story tests.** (§13.3) `@weasel-js/forge/test`, `@weasel-js/forge/play`.
- **Property tests.** `*.pbt.test.*`, excluded from routine runs; `WEASEL_PBT_RUNS`.
- **Measuring cost.** The perf suite and what a benchmark keeps (`weasel-perf-result/1`, `startRun`),
  `perf:compare`, the committed bench baseline.

---

## 15. Extending

Every seam named above, gathered by what an app or package wants to add.

### 15.1 Extension units

Written up: [Extension units](reference/15-extending/01-extension-units.md).

- **Packages.** core (with routing's action, tool, and dep seams re-exported), renderer, paint-kinds, stroke,
  export, quantity, prefs-schema, icons, cursor, modes, path-tools, hud, labkit, ui-canvas.
- **A node kind.** A painter in the node-shape registry (`registerNodeShape`), routing traits, properties (through
  `FeaturePreset.properties` or `SelectionPanel`'s `properties`), and inserts; `createNodeKindPreset` bundles them.
  Node upgrades (`SceneRegistry.upgrades`).
- **A pose shape.** A `PoseDescriptor`, a `PoseComposition` (the scene's `composition` option, a seam of its own),
  and what the rect-driven actions need from it.
- **Derived geometry.** `derivePose`, `derivePath`, and a registry key for each.
- **A render layer.** Custom slots, hit-testing, caching.
- **An affordance.** Regions and naming a target. An app's affordances, registered as a layer, report
  `layer:<layerId>` (a region's `hitKind` is dropped there); bindings name targets with `'affordance:<kind>'` or
  `{ kindOf: hitPredicate(...) }`.
- **An action.** A descriptor, its deps, its params, its default binding.
- **A behavior.** Shaping a move, resize, rotate, or insert.
- **A tool.** Bindings, owned actions, options.
- **A dep.** A schema entry and a source.
- **A keymap.** `createKeymapContribution`.
- **A snap source.**
- **A layout strategy.**
- **An op.** Two seams: the scene's own kinds (`scene.registerOp` or the `ops` option), and a factory for rebuilding
  external ops in restored history (`registerOpFactory`, `createOpRegistry`).
- **An edit pass.**
- **An arrival handler.** `scene.setArrivalHandler`.
- **A paint kind, a marker, a shader program, an effect, a texture.** A paint kind's draw half registers on its own
  (`registerPaintDrawKind`); `registerTexture`.
- **A content handler.**
- **An export format.**
- **A pref kind, a quantity display kind, a unit.** A custom pref kind is declared in `PrefHostKinds` and
  may say how it behaves with `registerPrefKind`. It is rendered by a `LeafRenderer` each surface takes under `renderers`, and repaired by a `PrefValidator` given
  to `repairPrefValue`.
- **An icon table, a cursor glyph.** Cursor glyphs have no registry: `cursorFor` takes only the built-in
  `CursorGlyphName`s; an app authors a `CursorGlyph` and calls `bakeCursor` on it.
- **A mode.**
- **A path-edit extension.**
- **A HUD widget, a headless component.** Neither registers: a widget goes on a `Hud` with `hud.add`; a
  `HeadlessComponent` is a contract each target calls.
- **A lab capability or chrome contribution.**

### 15.2 Shipping a feature

Written up: [Shipping a feature](reference/15-extending/02-shipping-a-feature.md).

- **A preset** (`FeaturePreset`, through `<SceneCanvas features>`) for behavior a canvas turns on; **a
  contribution** (`SurfaceContribution`, through `ambient`, an `AmbientContributionsProvider`, or a preset's own
  `contributions`) for what must attach to a surface. A preset carries contributions too.
- **Frame hooks and version requirements.** A requirement sits on a contribution only (`FeaturePreset` has no
  `requires`): `KitRequirements`, `checkRequirements`, `RequirementMismatch`, `VersionCheck`, `KIT_VERSIONS`.
- **Runtime and authoring halves in separate packages or subpaths**, never one barrel; `weasel.tier` and
  `check:tiers`.
- **Kit settings and a prefs schema for its tunables.**
- **Public surface only.** Nothing `@internal` reaches consumer code.

### 15.3 The registry catalog

Written up: [The registry catalog](reference/15-extending/03-the-registry-catalog.md).

- **By scope.** Module-wide (fonts, font outlines, paint kinds, draw kinds, markers, textures, shader sources,
  default node shapes, content handlers, export formats, units, display kinds, diagram outlines, mounted canvases,
  the shaper and bidi engine slots, modes, clocks, and op factories through `defaultOpRegistry`), per scene (op kinds
  through `scene.registerOp`, function fields, node shapes through `nodeShapesOf(scene)`, consulted first, and op
  factories when given their own `createOpRegistry`), per provider (actions, deps, icons), per canvas or component
  (tools and the tools slot, canvas layers, routing traits, node properties, `ingestion.handlers`, preset name
  claims, slot layers), per renderer (compiled programs), and in a lab (cameras, panel hosts, mark stores).
- **By rule.** Reflectable stores that stack (`push`) or replace in place (`set`), extension registries,
  priority-ordered predicate lists, read-only tables, a canvas's counted layer set (registering again moves a
  layer to the top), and the tools slot (the newest publisher still mounted).
- **Isolation.** Hosts that must not see each other's extensions: `WeaselProvider isolate`, `IconRegistryScope`,
  labkit's `TrialScope`.

---

## 16. Apps

### 16.1 In this repository

Written up: [In this repository](reference/16-apps/01-in-this-repository.md).

- **WeaselDraw** (`apps/draw`). A general vector editor on `editor`.
- **WeaselChart** (`apps/chart`). A diagram editor with charts in it, and a Pipeline mode that edits an effect
  pipeline (`EffectEditor`, `@weasel-js/diagram/effect`); where the guide's example ends up.
- **The site** (`apps/site`). The demo gallery, each demo a reference implementation of one feature.
- **The forge app** (`apps/forge`). The component workshop over the kit's own stories and those of `apps/draw` and
  `apps/ui-lab`, with the a11y suite.
- **The theme editor** (`apps/theme-editor`) and **the UI lab** (`apps/ui-lab`).
- **The devtools extension** (`apps/devtools-extension`).
- **Stoat** (`apps/guide-stoat`). The guide's running example, and its figure renderer (`figure.html`).
- **Shared modules** (`apps/shared`), among them `LABS`. Apps have no `package.json`; they reach packages through
  `weaselAliases` (`scripts/vite-aliases.ts`).

### 16.2 Outside it

Written up: [Outside it](reference/16-apps/02-outside-it.md).

- **segmento's lab.** A lab tuning an algorithm, over several pages.
- **agnew's lab.** A lab whose output is the product.
- **lbx-editor.** An editor for another program's file format, in physical units.
- **tracey.** A player that ships none of weasel at runtime.
- **skulkr's dashboard.** Live data in the UI kit, with no document: a scene it builds with `createScene` and syncs
  from live data inside `scene.untracked`, painted by a registered painter.

### 16.3 Shapes of app

Written up: [Shapes of app](reference/16-apps/03-shapes-of-app.md).

- **Editor, viewer, lab, dashboard, player.** What each takes from the engine and what it leaves out.
- **Viewers.** `SceneViewCanvas`, `CanvasView`, `DrawCanvas`; `viewerSelection` and `readOnlySelection`; the render
  worker (`@weasel-js/core/render-worker`) and `renderSceneToPixels`.
- **Composer and player in practice.** Where a player stops, and what the repository checks of a bundle
  (`check:treeshake`, `check:react-free`, `check:needs`); no script measures a viewer's whole bundle yet.
