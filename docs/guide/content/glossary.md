# Glossary

The words weasel uses with a fixed meaning, in alphabetical order. Each entry says what the word means in a
sentence or two, then where it is organized in the [ontology](ontology.md) and which chapter of the guide
teaches it. Where a word has two meanings, the entry gives both.

`docs/taxonomy.md` in the repository holds the long form of many of these, with the decisions behind them.


## A

### Action

A unit of user intent (move, delete, insert), declared once as a descriptor in a registry and run the same way from
a key, a drag, a button, or a menu. It says what to do, never how the input arrived.

[§5.3](ontology.md#53-actions) · Chapter [9](09-actions.md)

### Active tool

The one [tool](#tool) whose bindings are live in an [input scope](#input-scope). A canvas can have none.

[§5.12](ontology.md#512-tools) · Chapter [16](16-tools.md)

### Adapter

The object the interaction layer reads a scene through and writes it back through. `<SceneCanvas>` builds one from
the scene, so an app rarely touches it.

[§3.18](ontology.md#318-the-adapter) · Chapter [10](10-deps-and-the-adapter.md)

### Affordance

A reusable piece of interactive [chrome](#chrome), such as a resize handle. Its regions each declare a shape, a
paint, and the hit kind a press reports, so drawing and hit-testing come from one declaration.

[§5.15](ontology.md#515-affordances-and-chrome) · Chapter [18](18-picking-affordances-and-cursors.md)

### Ambient

Said of a binding or contribution that is live whatever tool is active. The lowest [scope tier](#scope-tier).

[§5.6](ontology.md#56-the-dispatcher), [§5.13](ontology.md#513-contributions) · Chapters [13](13-bindings-and-the-dispatcher.md), [17](17-presets-and-contributions.md)

### Animator

The frame loop that moves values toward [targets](#target): tweens, springs, holds, and timelines.

[§8.2](ontology.md#82-the-animator-animator) · Chapter [41](41-time-and-the-animator.md)

### Annotation layer

A [scene layer](#layer) flagged `annotation`. Its nodes draw and save with the document, but export leaves them out
and content picking passes through them.

[§3.4](ontology.md#34-scene-layers), [§6.12](ontology.md#612-measuring-measure) · Chapters [5](05-the-scene-tree.md), [19](19-snapping-guides-and-measuring.md)


## B

### Backend

The GPU API a canvas renders through: WebGL 2 or WebGPU. There is no 2D canvas path.

[§4.2](ontology.md#42-the-renderer-renderer) · Chapter [39](39-the-renderer.md)

### Batch

Several changes recorded as one [undo entry](#undo-entry) (`scene.batch`, `applyBatch`). The renderer also batches,
in another sense: it merges draw commands into draw calls.

[§3.12](ontology.md#312-changing-a-scene), [§4.2](ontology.md#42-the-renderer-renderer) · Chapters [6](06-ops.md), [39](39-the-renderer.md)

### Behavior

A composable extension to an [ongoing action](#ongoing-action) that shapes its proposed result each frame and at
the end (`snapToContainer`, `clampMinSize`).

[§5.8](ontology.md#58-behaviors) · Chapter [14](14-drags-and-previews.md)

### Binding

A [gesture](#gesture) paired with an [action](#action), with options. The unit the [dispatcher](#dispatcher) ranks.

[§5.5](ontology.md#55-bindings) · Chapter [13](13-bindings-and-the-dispatcher.md)

### blits

The animation kernel under the [animator](#animator) (`@msb235/blits`): voices, clocks, easing, and mixing.

[§8.2](ontology.md#82-the-animator-animator) · Chapter [41](41-time-and-the-animator.md)

### Bounds

An axis-aligned rectangle, `{ x, y, width, height }`. What a [pose descriptor](#pose-descriptor) reduces any pose
to.

[§3.6](ontology.md#36-pose-descriptors) · Chapter [24](24-paths.md)

## C

### Canvas

The HTML `<canvas>` element, and the component that owns one (`<SceneCanvas>`). Not the [page](#page) drawn on it,
and not the [workspace](#workspace) around the page.

[§1.3](ontology.md#13-words-with-fixed-meanings), [§4.3](ontology.md#43-canvases) · Chapters [2](02-a-scene-and-a-canvas.md), [3](03-where-things-are.md)

### Capability

In modes, a tag saying what a tool or contribution does, as `noun.verb` (`scene.edit`, `view.navigate`); a
[mode](#mode) allows or bars tools by tag, or by a pattern over tags (`path.*`, `*.create`). In labkit, a facility an [instrument](#instrument) asks for (`canvas`, `clock`, `undo`).

[§5.19](ontology.md#519-modes-and-capabilities-modes), [§13.2](ontology.md#132-labs-labkit) · Chapters [29](29-modes-and-capabilities.md), [33](33-instruments-and-trials.md)

### Carry

A gesture that begins with a press on page chrome and ends over a canvas: how a palette item is dragged in.

[§5.20](ontology.md#520-content-arriving) · Chapter [27](27-clipboard-drop-and-paste.md)

### Change feed

The scene's record of what changed since a given version (`changesSince`). Indexes read it instead of rescanning
the scene.

[§3.14](ontology.md#314-the-change-feed) · Chapters [25](25-nodes-that-follow-other-nodes.md), [36](36-large-scenes.md)

### Chrome

Everything drawn or mounted that is not the document: handles, outlines, overlays, panels, toolbars.

[§5.15](ontology.md#515-affordances-and-chrome) · Chapter [18](18-picking-affordances-and-cursors.md)

### Claim

A hit on [chrome](#chrome) that reserves the press for the chrome's owner, whatever tool is active.

[§5.15](ontology.md#515-affordances-and-chrome) · Chapter [18](18-picking-affordances-and-cursors.md)

### Clip

Two meanings. A node clipping its children to its outline (`clip`). And an animation timeline stored as data.

[§3.8](ontology.md#38-what-a-container-does-for-its-children), [§8.4](ontology.md#84-timelines-and-clips-animator) · Chapters [5](05-the-scene-tree.md), [43](43-clips-rigs-and-skins.md)

### Clock

A position in time moved by a rate, with loops and seeking. What an animator, a simulation, or a lab's trial runs
on.

[§8.1](ontology.md#81-clocks-clock) · Chapter [41](41-time-and-the-animator.md)

### Composer and player

The two halves of a common app shape: a full authoring app, and a small runtime that shows what it made. Package
lines are drawn so a player installs no authoring code.

[§1.1](ontology.md#11-what-weasel-is) · Chapters [1](01-what-weasel-is.md), [51](51-composer-and-player.md)

### Composition

The rule a scene uses to combine a child's [pose](#pose) with its parent's (`RIGID_POSE_COMPOSITION`).

[§3.5](ontology.md#35-poses-and-frames) · Chapter [5](05-the-scene-tree.md)

### Container

A node that frames or lays out its children. Its pose is their [frame](#frame), and it may add a layout, a clip,
units, or page behavior.

[§3.8](ontology.md#38-what-a-container-does-for-its-children) · Chapters [5](05-the-scene-tree.md), [23](23-containers-layout-and-pages.md)

### Contribution

A registry entry that says what it adds (bindings, actions, deps, an overlay) and when it is eligible. A
`SurfaceContribution` is the canvas's form, which adds layers, views, and frame hooks.

[§5.13](ontology.md#513-contributions) · Chapter [17](17-presets-and-contributions.md)


## D

### Dep

Live state an [action](#action) asks for by name (`scene`, `selection`, `view`), answered at dispatch time by
whoever sourced it. Overriding a dep changes what a tool acts on without touching the tool.

[§5.4](ontology.md#54-deps-dependencies) · Chapter [10](10-deps-and-the-adapter.md)

### Derived node

A node whose pose or path is computed from other nodes (`dependsOn`, `derivePose`, `derivePath`), such as a
connector between two boxes.

[§3.7](ontology.md#37-derived-nodes) · Chapter [25](25-nodes-that-follow-other-nodes.md)

### Dispatch record

What the dispatcher writes for each input it resolves: every binding that matched, and why it won or lost. The dispatch trace is a
rolling buffer of them.

[§5.6](ontology.md#56-the-dispatcher), [§14.2](ontology.md#142-traces) · Chapters [13](13-bindings-and-the-dispatcher.md), [50](50-devtools-debugging-and-tests.md)

### Dispatcher

What turns one input into one action: it matches [bindings](#binding), ranks them, and walks the list until one
runs. It mounts on any element, not only a canvas.

[§5.6](ontology.md#56-the-dispatcher) · Chapter [13](13-bindings-and-the-dispatcher.md)

### Document

Two meanings. In talk about the UI, the [page](#page): the paper drawn on the canvas. In sessions, what is saved
and undone (nodes, layers, document values, history), as against an [editing session](#editing-session)'s selection
and previews.

[§1.3](ontology.md#13-words-with-fixed-meanings), [§3.17](ontology.md#317-editing-sessions) · Chapters [3](03-where-things-are.md), [38](38-documents-and-editing-sessions.md)

### Document value

A named value that belongs to the document and is not a node (`scene.doc`): a grid's spacing, a diagram's theme.

[§3.11](ontology.md#311-document-values) · Chapter [11](11-saving-and-loading.md)

### Domain

A source directory in core that groups one area's primitives. An organizing principle, not a runtime concept.

[§1.3](ontology.md#13-words-with-fixed-meanings)

### Draw command

What a [painter](#painter) or [render layer](#layer) returns: a path, group, text, image, run of sprites, or shader
quad, as data the renderer draws.

[§4.1](ontology.md#41-draw-commands) · Chapter [4](04-painting.md)


## E

### Edit pass

A function the scene runs after an edit to keep a relation true, inside that edit's undo entry (`addEditPass`).

[§3.12](ontology.md#312-changing-a-scene) · Chapter [25](25-nodes-that-follow-other-nodes.md)

### Editing session

What one editor is doing with a [document](#document): its selection, previews, and scroll offsets. Several
sessions can share one document. The [view](#view) and the [active tool](#active-tool) belong to the canvas.

[§3.17](ontology.md#317-editing-sessions) · Chapter [38](38-documents-and-editing-sessions.md)

### Effect

Two meanings. A renderer effect is a full-screen pass a group names (blur, vignette). A path effect is a node drawn
from hidden source paths (bend along, repeat along).

[§4.2](ontology.md#42-the-renderer-renderer), [§6.9](ontology.md#69-path-effects-and-warps-path-tools) · Chapters [39](39-the-renderer.md), [25](25-nodes-that-follow-other-nodes.md)

### Eligibility

The conditions under which a [contribution](#contribution)'s bindings are live: focus, a held key, always, a claim,
a mode's capabilities, an open keymap.

[§5.13](ontology.md#513-contributions) · Chapter [17](17-presets-and-contributions.md)

### Extension unit

One kind of thing an app can add to the engine: a node kind, an action, a snap source, and so on.

[§15.1](ontology.md#151-extension-units) · Chapter [48](48-extension-units.md)


## F

### Feature

Behavior a canvas turns on through its `features` prop. A feature ships as a [preset](#preset).

[§5.14](ontology.md#514-presets) · Chapter [17](17-presets-and-contributions.md)

### Follower

A node whose pose follows others (`dependsOn`), such as a connector. On a paged document it lives on the page its
dependencies share, or in the [page run](#page-run) when they span pages.

[§3.7](ontology.md#37-derived-nodes), [§3.10](ontology.md#310-pages) · Chapters [23](23-containers-layout-and-pages.md), [25](25-nodes-that-follow-other-nodes.md)

### Forge

The component workshop: Storybook story files rendered as lab [trials](#trial).

[§13.3](ontology.md#133-the-component-workshop-forge) · Chapter [35](35-forge.md)

### Frame

The coordinate system a [container](#container)'s pose gives its children.

[§3.5](ontology.md#35-poses-and-frames) · Chapter [5](05-the-scene-tree.md)


## G

### Gesture

The form input takes: a click, a drag, a wheel turn, a key, a pinch. It says how input arrives, never what it does.

[§5.1](ontology.md#51-gestures) · Chapter [12](12-gestures.md)

### Gesture spec

A description of one gesture a binding listens for: its kind, modifiers, target, and [phase](#phase).

[§5.1](ontology.md#51-gestures) · Chapter [12](12-gestures.md)

### Group

A structural node (`kind: 'group'`) that draws nothing of its own and holds children. What Cmd+G makes. Not a
[selection](#selection).

[§3.2](ontology.md#32-nodes), [§3.16](ontology.md#316-selection) · Chapters [5](05-the-scene-tree.md), [8](08-selection-and-groups.md)


## H

### Hand-off

A drag changing hands in flight: its action returns `'pass'`, and the dispatcher gives the drag to the next
candidate.

[§5.7](ontology.md#57-ongoing-actions) · Chapter [14](14-drags-and-previews.md)

### Handle

Two meanings. An ongoing handle is what an [ongoing action](#ongoing-action)'s `start` returns: the dispatcher
calls its `onMove` each frame and its `onEnd` once. A resize or rotation handle is an [affordance](#affordance).

[§5.7](ontology.md#57-ongoing-actions), [§5.15](ontology.md#515-affordances-and-chrome) · Chapters [14](14-drags-and-previews.md), [18](18-picking-affordances-and-cursors.md)

### Headless

Without a surface. In `ui-logic`, behavior written once and drawn both by the DOM and on a canvas. In `headless`,
rendering from Node.

[§11.2](ontology.md#112-headless-behavior-ui-input-ui-logic), [§4.10](ontology.md#410-rendering-off-screen) · Chapters [30](30-the-ui-kit.md), [40](40-export-and-rendering-off-screen.md)

### History

The undo stack: entries of [ops](#op), each with a label. One per document.

[§2.4](ontology.md#24-history-history), [§3.13](ontology.md#313-history-on-a-scene) · Chapter [7](07-history-and-undo.md)

### Hold

Two meanings. In animation, a value shown in place of the committed one. In the UI kit, a disabled or read-only
state with a reason.

[§8.3](ontology.md#83-targets-and-holds-animator), [§11.1](ontology.md#111-the-ui-kit-ui) · Chapters [41](41-time-and-the-animator.md), [30](30-the-ui-kit.md)

### HUD

Widgets drawn on the canvas in WebGL (buttons, lists, windows), hit ahead of the tool.

[§11.6](ontology.md#116-widgets-on-the-canvas-hud) · Chapter [30](30-the-ui-kit.md)


## I

### Ingest

The action that turns dropped or pasted content into nodes, through content handlers.

[§5.20](ontology.md#520-content-arriving) · Chapter [27](27-clipboard-drop-and-paste.md)

### Ink

The part of a node a pointer can hit: its fill and stroke as drawn, not its bounding box.

[§5.16](ontology.md#516-picking) · Chapter [18](18-picking-affordances-and-cursors.md)

### Input scope

A canvas's own actions registry, dep registry, and [active tool](#active-tool).

[§5.10](ontology.md#510-input-scopes) · Chapter [15](15-keys-scopes-and-keymaps.md)

### Instrument

In a [lab](#lab), the function that takes a config and draws. A [trial](#trial) is one run of it.

[§13.2](ontology.md#132-labs-labkit) · Chapter [33](33-instruments-and-trials.md)

### Interaction

A [gesture](#gesture) bound to an [action](#action).

[§1.3](ontology.md#13-words-with-fixed-meanings), [§5.5](ontology.md#55-bindings) · Chapter [13](13-bindings-and-the-dispatcher.md)

### Invocation context

What an action receives when it runs: world and screen points, modifiers, [deps](#dep), and params
(`InvocationCtx`).

[§5.3](ontology.md#53-actions) · Chapter [9](09-actions.md)


## J

### Journal

A scoped sub-history that keeps its own steps and lands in the main [history](#history) as one entry.

[§2.4](ontology.md#24-history-history) · Chapter [7](07-history-and-undo.md)


## K

### Keymap

A set of bindings live only while it is open, reached through a [leader](#leader) key.

[§5.11](ontology.md#511-keymaps) · Chapter [15](15-keys-scopes-and-keymaps.md)

### Kit

The engine's own shipped surface, as in "kit action" or "kit setting". The `kit:*` prefix is reserved.

[§1.3](ontology.md#13-words-with-fixed-meanings)

### Kit setting

A value every component reads (a timing, a radius, a target size), set once for the app.

[§12.3](ontology.md#123-kit-settings-react) · Chapter [21](21-one-schema-every-surface.md)


## L

### Lab

A page where parameters change and something redraws, built on labkit.

[§13.2](ontology.md#132-labs-labkit) · Chapter [33](33-instruments-and-trials.md)

### Layer

Two different things. A scene layer groups nodes and sets their order, visibility, and lock. A render layer is a
named draw function in a [slot](#slot) of the canvas.

[§3.4](ontology.md#34-scene-layers), [§4.5](ontology.md#45-render-layers-and-slots) · Chapters [5](05-the-scene-tree.md), [4](04-painting.md)

### Layout strategy

A [container](#container)'s policy for where its children go, where a drop lands, and how siblings reflow.

[§3.9](ontology.md#39-layout) · Chapter [23](23-containers-layout-and-pages.md)

### Leader

The binding that opens a [keymap](#keymap).

[§5.11](ontology.md#511-keymaps) · Chapter [15](15-keys-scopes-and-keymaps.md)

### Leaf

A node with no children. Not a kind: a [mark](#mark) can have children.

[§1.3](ontology.md#13-words-with-fixed-meanings), [§3.3](ontology.md#33-the-tree) · Chapter [5](05-the-scene-tree.md)

### Level of detail

Drawing a node more simply when it is small on screen, by picking a [rung](#rung) of its painter's ladder.
Abbreviated LOD.

[§4.12](ontology.md#412-large-scenes) · Chapter [36](36-large-scenes.md)

### Locus

In snapping, where a [probe](#probe) may land: a point, a line, or a plane.

[§5.18](ontology.md#518-snapping) · Chapter [19](19-snapping-guides-and-measuring.md)


## M

### Mark

A node that draws itself (`kind: 'mark'`) and is hit by its [ink](#ink).

[§3.2](ontology.md#32-nodes) · Chapter [5](05-the-scene-tree.md)

### Marquee

A rectangle dragged on empty canvas to select what it covers.

[§6.1](ontology.md#61-selecting-editing) · Chapter [22](22-the-editing-presets.md)

### Mode

A state that says which tools may run (path edit, text edit, crop), entered and left as an undoable step.

[§5.19](ontology.md#519-modes-and-capabilities-modes) · Chapter [29](29-modes-and-capabilities.md)


## N

### Node

One entry in the scene tree: a [mark](#mark) or a [group](#group), with an id, a layer, a pose, and data.

[§3.2](ontology.md#32-nodes) · Chapters [2](02-a-scene-and-a-canvas.md), [5](05-the-scene-tree.md)

### Node shape

An entry in the painter registry: how one kind of node is painted, hit, and simplified.

[§4.6](ontology.md#46-painters) · Chapters [4](04-painting.md), [48](48-extension-units.md)


## O

### Offhand

Said of a tool held by a key while another tool stays active, as Space holds the hand tool.

[§5.9](ontology.md#59-keys) · Chapters [15](15-keys-scopes-and-keymaps.md), [16](16-tools.md)

### Ongoing action

An action that runs for the length of a gesture, such as a drag, through a [handle](#handle). The other timing is
immediate.

[§5.7](ontology.md#57-ongoing-actions) · Chapter [14](14-drags-and-previews.md)

### Ontology

The [map of everything weasel has](ontology.md), by subject. This glossary and the guide's chapters point into it.

### Op

An invertible mutation of a scene. Everything undoable is made of ops.

[§3.12](ontology.md#312-changing-a-scene) · Chapter [6](06-ops.md)

### Operands

What an edit acts on: the selection by default, or whatever an app's `operands` dep names.

[§3.16](ontology.md#316-selection) · Chapters [8](08-selection-and-groups.md), [10](10-deps-and-the-adapter.md)

### Overlay

Chrome an ongoing action or a contribution draws over the scene without changing it: a marquee, a lasso.

[§5.7](ontology.md#57-ongoing-actions) · Chapter [14](14-drags-and-previews.md)

### Override

A node's value for a frame (pose, alpha, path, or data), read by drawing and hit-testing and never by history or
saving. How a drag or an animation shows without writing the document.

[§3.15](ontology.md#315-overrides) · Chapters [14](14-drags-and-previews.md), [42](42-animating-a-scene.md)


## P

### Page

The white paper drawn on the canvas at the world origin. In a document with several, each is a container node
marked `page`.

[§1.3](ontology.md#13-words-with-fixed-meanings), [§3.10](ontology.md#310-pages) · Chapters [3](03-where-things-are.md), [23](23-containers-layout-and-pages.md)

### Page run

A document's pages in order, with the layout that places them.

[§3.10](ontology.md#310-pages) · Chapter [23](23-containers-layout-and-pages.md)

### Paint

Two meanings. A fill or stroke value (a color, a gradient, a pattern), which is data. And the act of drawing a
frame, which the canvas does on its own loop, apart from React rendering.

[§2.2](ontology.md#22-paint-and-stroke-paint-stroke-paint-kinds), [§4.4](ontology.md#44-the-paint-loop) · Chapter [4](04-painting.md)

### Paint kind

One of the forms a [paint](#paint) can take, named by its `kind`: a solid color, a gradient, a tile pattern, an
image, a texture, or a mesh gradient. Each is an entry in a registry that holds how the kind draws, how an editor
seeds and edits it, and how it is written to SVG, so an app can register a kind of its own.

[§2.2](ontology.md#22-paint-and-stroke-paint-stroke-paint-kinds), [§15.1](ontology.md#151-extension-units) · Chapter [4](04-painting.md)

### Painter

The function that turns one node at its pose into [draw commands](#draw-command).

[§4.6](ontology.md#46-painters) · Chapter [4](04-painting.md)

### Parallax

Planes drawn through views derived from the main one, so they pan and zoom at different rates.

[§4.8](ontology.md#48-views-within-a-canvas-and-parallax) · Chapter [37](37-more-than-one-view.md)

### Param

An input to an [action](#action). An action's params are a schema, so a panel can edit them afterward.

[§5.3](ontology.md#53-actions), [§12.4](ontology.md#124-one-schema-every-surface) · Chapters [9](09-actions.md), [21](21-one-schema-every-surface.md)

### Params

The settings-editing surfaces as a family: `PropertyPanel`, `Prefs`, and labkit's `ControlPanel`. Not a component.

[§1.3](ontology.md#13-words-with-fixed-meanings), [§12.4](ontology.md#124-one-schema-every-surface) · Chapter [21](21-one-schema-every-surface.md)

### Path

Vector geometry: segments in a frame. Also a pose type, for a node whose geometry is a path.

[§2.1](ontology.md#21-geometry-geom), [§3.6](ontology.md#36-pose-descriptors) · Chapter [24](24-paths.md)

### Phase

Where a gesture channel is when an input arrives: `initial` (nothing in flight) or `engaged` (a gesture is
running).

[§5.1](ontology.md#51-gestures) · Chapter [12](12-gestures.md)

### Pick

To find what is under the pointer. Picking tests [ink](#ink), with a tolerance in screen pixels.

[§5.16](ontology.md#516-picking) · Chapter [18](18-picking-affordances-and-cursors.md)

### Ply

One writer's entries in the [override](#override) table, so a drag and an animation can both show on a node and
leave separately.

[§3.15](ontology.md#315-overrides) · Chapter [42](42-animating-a-scene.md)

### Pointer session

One pointer held down, from press to release: the DOM layer under a gesture, which settles capture and lost
releases.

[§5.2](ontology.md#52-recognizing-and-matching) · Chapter [12](12-gestures.md)

### Pose

A node's geometry, in whatever shape the app chooses: a rect, a rotated rect, a path, a 3D transform. Relative to
its parent.

[§3.5](ontology.md#35-poses-and-frames) · Chapters [3](03-where-things-are.md), [5](05-the-scene-tree.md)

### Pose descriptor

A small projection that lets the rect-driven machinery (resize, align, marquee) work on any pose shape.

[§3.6](ontology.md#36-pose-descriptors) · Chapters [24](24-paths.md), [48](48-extension-units.md)

### Pref

One setting declared in a [prefs schema](#prefs-schema).

[§12.1](ontology.md#121-schemas-prefs-schema) · Chapter [20](20-schemas-and-stores.md)

### Prefs schema

Settings declared as plain data: leaves, groups, and conditions. One schema draws every settings surface.

[§12.1](ontology.md#121-schemas-prefs-schema) · Chapters [20](20-schemas-and-stores.md), [21](21-one-schema-every-surface.md)

### Prefs source

Where a settings surface reads and writes: a store, a record, or a selection.

[§12.2](ontology.md#122-stores-prefs) · Chapter [21](21-one-schema-every-surface.md)

### Preset

A package of behavior a canvas turns on through `features`: actions, tools, and whatever else they need.

[§5.14](ontology.md#514-presets) · Chapter [17](17-presets-and-contributions.md)

### Preview

What an [ongoing action](#ongoing-action) shows before it commits, through [overrides](#override) or a ghost layer.

[§5.7](ontology.md#57-ongoing-actions) · Chapter [14](14-drags-and-previews.md)

### Primitive

An exported building block of a [domain](#domain): a hook, a layer factory, a type.

[§1.3](ontology.md#13-words-with-fixed-meanings)

### Probe

In snapping, a point of the thing being moved that may land on a [locus](#locus).

[§5.18](ontology.md#518-snapping) · Chapter [19](19-snapping-guides-and-measuring.md)


## Q

### Quantity

A number with a unit.

[§2.5](ontology.md#25-numbers-with-units-quantity) · Chapter [20](20-schemas-and-stores.md)


## R

### Reach

Two meanings. In the [visibility index](#visibility-index), the box covering everything a node and its descendants
can draw. In snapping, how far in screen pixels a snap pulls.

[§4.12](ontology.md#412-large-scenes), [§5.18](ontology.md#518-snapping) · Chapters [36](36-large-scenes.md), [19](19-snapping-guides-and-measuring.md)

### Registry

A named table that things are registered in and read back from: actions, deps, painters, fonts, ops.

[§2.3](ontology.md#23-registries-registry), [§15.3](ontology.md#153-the-registry-catalog) · Chapter [49](49-registries.md)

### Render order

The order nodes are drawn in: layers bottom to top, then the tree depth-first.

[§3.3](ontology.md#33-the-tree) · Chapter [5](05-the-scene-tree.md)

### Renderer

`WeaselRenderer`: draw commands in, pixels out, with no knowledge of scenes.

[§4.2](ontology.md#42-the-renderer-renderer) · Chapter [39](39-the-renderer.md)

### Rig

A skeleton bound to nodes.

[§8.7](ontology.md#87-rigs-and-skins-animator-core-rig) · Chapter [43](43-clips-rigs-and-skins.md)

### Route

A [gesture spec](#gesture-spec) written as a string, such as `[initial] click => empty +shift`.

[§5.1](ontology.md#51-gestures) · Chapter [12](12-gestures.md)

### Rung

One step of a painter's [level-of-detail](#level-of-detail) ladder (`full`, `box`, `none`).

[§4.12](ontology.md#412-large-scenes) · Chapter [36](36-large-scenes.md)


## S

### Scene

The tree of nodes, with its history. Logical, not visual: not the [canvas](#canvas) and not the [page](#page).

[§3.1](ontology.md#31-a-scene) · Chapter [2](02-a-scene-and-a-canvas.md)

### Scope tier

A binding's rank by where it comes from: a held hotkey, the active tool, or [ambient](#ambient).

[§5.6](ontology.md#56-the-dispatcher) · Chapter [13](13-bindings-and-the-dispatcher.md)

### Selection

The transient set of selected ids. Not stored in the document, and not a [group](#group).

[§3.16](ontology.md#316-selection) · Chapter [8](08-selection-and-groups.md)

### Selection overlay

The outline and handles drawn around the selection.

[§5.15](ontology.md#515-affordances-and-chrome) · Chapter [18](18-picking-affordances-and-cursors.md)

### Skin

Per-point joint weights that bend a path with a [rig](#rig).

[§8.7](ontology.md#87-rigs-and-skins-animator-core-rig) · Chapter [43](43-clips-rigs-and-skins.md)

### Slot

A named position in a canvas's stack of render [layers](#layer) (`grid`, `scene`, `selectionOverlay`).

[§4.5](ontology.md#45-render-layers-and-slots) · Chapter [4](04-painting.md)

### Snap session

One gesture's use of the snapper, from `begin` to `end`. A gesture asks the session and never talks to a [snap
source](#snap-source).

[§5.18](ontology.md#518-snapping) · Chapter [19](19-snapping-guides-and-measuring.md)

### Snap source

One kind of snap target: a grid, guides, sibling edges, path anchors.

[§5.18](ontology.md#518-snapping) · Chapter [19](19-snapping-guides-and-measuring.md)

### Specificity

How narrowly a [gesture spec](#gesture-spec) matches. A tiebreak when several bindings match one input.

[§5.2](ontology.md#52-recognizing-and-matching), [§5.6](ontology.md#56-the-dispatcher) · Chapters [12](12-gestures.md), [13](13-bindings-and-the-dispatcher.md)

### Stoat

The guide's running example: a diagram editor that starts as three rectangles and ends as WeaselChart.

[§16.1](ontology.md#161-in-this-repository) · Chapter [1](01-what-weasel-is.md)

### Stroke

The line drawn along a path's outline: its width, cap, join, dash, alignment, and arrowheads.

[§2.2](ontology.md#22-paint-and-stroke-paint-stroke-paint-kinds) · Chapter [4](04-painting.md)

### System layer

A scene [layer](#layer) named in the scene's type, as against a user layer added at runtime.

[§3.4](ontology.md#34-scene-layers) · Chapter [5](05-the-scene-tree.md)


## T

### Target

Three meanings. In a [gesture spec](#gesture-spec), what the pointer is over: empty canvas, a body, an affordance.
In animation, a value the animator moves. In kit settings, a hit size in screen pixels.

[§5.1](ontology.md#51-gestures), [§8.3](ontology.md#83-targets-and-holds-animator), [§4.11](ontology.md#411-devices) · Chapters [12](12-gestures.md), [41](41-time-and-the-animator.md), [18](18-picking-affordances-and-cursors.md)

### Thunked param

A binding param given as a function, so a change made mid-gesture is read.

[§5.5](ontology.md#55-bindings) · Chapters [13](13-bindings-and-the-dispatcher.md), [16](16-tools.md)

### Tier

A package's place in the dependency order: `base`, `core`, `plugin`, or `other`. For bindings, see [scope
tier](#scope-tier).

[§1.2](ontology.md#12-packages) · Chapter [1](01-what-weasel-is.md)

### Tile

A square of a layer's pixels, kept in a pyramid by zoom level.

[§4.12](ontology.md#412-large-scenes) · Chapter [36](36-large-scenes.md)

### Token

A named theme value (`--wzl-*`), read by CSS and by the canvas.

[§11.3](ontology.md#113-themes-theme) · Chapter [31](31-themes-icons-and-cursors.md)

### Tool

A declarative shell: a list of [bindings](#binding) that are live while the tool is active or its key is held. A
tool handles nothing itself.

[§5.12](ontology.md#512-tools) · Chapter [16](16-tools.md)

### Tool option

A setting of one tool, such as a brush size, declared as a schema.

[§5.12](ontology.md#512-tools), [§6.15](ontology.md#615-brushes-and-tool-options-brush) · Chapters [16](16-tools.md), [21](21-one-schema-every-surface.md)

### Transient op

An [op](#op) applied with no history entry.

[§3.12](ontology.md#312-changing-a-scene) · Chapter [6](06-ops.md)

### Trial

One run of a lab's [instrument](#instrument) over a config.

[§13.2](ontology.md#132-labs-labkit) · Chapter [33](33-instruments-and-trials.md)


## U

### Undo entry

One step of [history](#history): the ops of one batch, with a label.

[§3.13](ontology.md#313-history-on-a-scene) · Chapter [7](07-history-and-undo.md)

### Unit scope

The units a [container](#container) gives the nodes inside it.

[§3.8](ontology.md#38-what-a-container-does-for-its-children), [§2.5](ontology.md#25-numbers-with-units-quantity) · Chapter [23](23-containers-layout-and-pages.md)


## V

### View

The camera's state: the world point at the canvas's top-left, and pixels per world unit on each axis. The value a
[viewport](#viewport) holds.

[§4.7](ontology.md#47-the-view) · Chapter [3](03-where-things-are.md)

### Viewport

The part of the world a canvas shows. Its state is a [view](#view). In code, `viewport` names three things: the
core directory that owns the view (`core/viewport`), the `<SceneCanvas viewport>` options that configure
navigation, and the `viewport.*` actions such as `viewport.dragPan`. A viewport layer (`createViewportLayer`) is an
inset view drawn inside a canvas.

[§4.7](ontology.md#47-the-view), [§4.8](ontology.md#48-views-within-a-canvas-and-parallax) · Chapters [3](03-where-things-are.md), [17](17-presets-and-contributions.md), [37](37-more-than-one-view.md)

### Visibility index

A tree of node [reach](#reach) boxes, kept current from the [change feed](#change-feed), so a frame costs what is
on screen.

[§4.12](ontology.md#412-large-scenes) · Chapter [36](36-large-scenes.md)


## W

### Workspace

The striped or gray area around the [page](#page).

[§1.3](ontology.md#13-words-with-fixed-meanings) · Chapter [3](03-where-things-are.md)

### World space

The coordinates nodes live in, as against screen pixels. The [view](#view) converts between them.

[§4.7](ontology.md#47-the-view) · Chapter [3](03-where-things-are.md)


## Y

### Yoke

What several canvases share on purpose: the active tool and the gesture in flight, and history when they show one
scene.

[§5.10](reference/05-input/10-input-scopes.md) · Chapter [15](15-keys-scopes-and-keymaps.md)
