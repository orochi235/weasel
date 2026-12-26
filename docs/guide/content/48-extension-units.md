# 48. Extension units

Since Chapter 4, Stoat has added to the engine through seams made for it: a painter, an action, a tool, a snap source.
Each is an **extension unit**: a value of a type the kit declares, handed over through a registering call, a prop, or a
role of a preset. This chapter gathers the units, says which to reach for, and ships Stoat's own as one **feature**: its
box kind, a snap source, its resize behavior, and its Box tool, in one preset. The example is a side example, off the
line of Stoat: three boxes on a bare canvas, where everything Stoat-like arrives through that preset.

```weasel-embed
chapter: 48
width: 832
height: 410
```

Press Box in the palette (or R) and drag on empty canvas: a box labeled Drawn appears, and the History panel gains
Draw box. Drag the small orange box toward the middle of the green one, and once its center comes within 24 pixels
of the green box's center, it jumps so the two centers meet, and a mark appears there while you hold it. Drag a
resize handle inward, and the box stops at 60 by 40. Then clear Editing: Select, Lasso, and Box leave the palette,
the Hand stays and turns active, the boxes still draw, and a drag or the wheel pans. That is what a player gets.

A composer's canvas takes the feature beside the kit's presets, and a player's takes only its runtime half:

```tsx
--8<-- "stoat/src/steps/48-feature/Feature.tsx:composer-and-player"
```

## The units

A unit often has several homes: a preset role or a prop for one canvas, and a module-level `register…` call, which
returns a disposer, for every canvas on the page.

| To add | The unit | Installed through | Chapter |
|---|---|---|---|
| How a kind of node paints | A painter, `NodeShapeEntry` | A preset's `shapes`, `nodeShapesOf(scene).register`, or `registerNodeShape` | 4, 17 |
| Which kind a node is | A routing entry, `NodeRoutingEntry` | A preset's `routing`, or `<SceneCanvas routing>` | 21 |
| What an inspector edits on it | A properties entry, `NodePropertiesEntry` | A preset's `properties` | 21 |
| What a tool's drag makes | The `insert` dep, or an `InsertNodeFactory` | `useDepSource('insert', …)`, or `insertNodeFactories` | 16 |
| A pose of another shape | `PoseDescriptor` and `PoseComposition` | `<SceneCanvas poseDescriptor>`, and the scene's `composition` option | 24, 5 |
| A pose or path computed from other nodes | `derivePose`, `derivePath`, and a registry key | The node's fields, and the scene's `registry` | 25 |
| Something drawn on the canvas | A render layer | `<SceneCanvas layers>`, or a preset's `layers` | 4 |
| Something drawn to grab | An affordance | `composeAffordanceLayer`, registered as a layer | 18 |
| Something a person can do | An action | `useAction`, or a preset's `actions` | 9 |
| A change to what a drag does | A behavior | A binding's `opts.behaviors`, a preset's `moveBehaviors` or `resizeBehaviors`, or the `resizePolicy` dep | 14 |
| A way of working the canvas | A tool | `defineTool`, then a preset's `tools` | 16 |
| A value an action reads | A dep | `useDepSource`, or a contribution's `deps` | 10 |
| Keys under a leader | A keymap | `createKeymapContribution` | 15 |
| Where a drag lands | A snap source | A preset's `snapSources`, `<SceneCanvas snap>`'s `sources`, or `useSnapSource` | 19 |
| How a container places its children | A layout strategy | A node's `layout`, saved by a key in the scene's `registry` | 23 |
| A kind of change to the scene | An op kind, or an edit pass | `scene.registerOp`, `scene.addEditPass` | 6 |
| What pasted or dropped content becomes | A content handler | A preset's `contentHandlers`, or `registerContentHandler` | 27 |
| A file to export | An export format | `registerExportFormat` | 40 |
| A paint, a shader, a pass over the frame | A paint kind, a program, an effect | `registerPaintKind`, `registerProgram`, `registerEffect` | 39 |
| A setting | A leaf of a prefs schema | The schema a store is opened on | 20 |
| A glyph, a cursor | An icon table, an authored cursor glyph | `<WeaselProvider icons>`, and `bakeCursor` | 31 |
| Which tools may run | A mode | `createModeRegistry`, then `<SceneCanvas modes>` | 29 |
| What path edit does | A path-edit extension | A preset's `pathEdit` | 24 |
| A control drawn on the canvas | A HUD widget | `useHud(canvasRef)`, then `hud.button(…)` and the like | 30 |
| What a lab's trial provides | A capability | A field of the instrument | 33 |

A different value under an id already held throws for node shapes, content handlers, programs, and effects, unless
`replace` is passed, and stacks over the old one for paint kinds, markers, export formats, and units.
[Extension units](reference/15-extending/01-extension-units.md) gives every unit's type and members.

## A node kind, end to end

A kind of node is four traits, each owned by a different part of the kit, and Stoat's box has all four. Its painter
(Chapter 4) draws it and says what of it can be grabbed. Its routing entry (Chapter 21) tests a node's data and names
its kind, which the inspector and the canvas's input routing read. Its properties entry (Chapter 21) is the schema an
inspector edits under that name. Its insert (Chapter 16) is what a tool's drag makes. The feature hands the canvas
the routing and properties entries as preset roles, and names the kind its insert builds:

```ts
--8<-- "stoat/src/steps/48-feature/authoring.ts:box-kind"
```

A preset's painter is registered in the scene's own registry, `nodeShapesOf(scene)`, while a canvas runs the preset;
`registerNodeShape` registers one for every scene. Last of all comes the kit's fallback, `kit:rect-fallback`, which
paints any rect-posed mark nothing claimed as a plain rectangle in its `fill` and `stroke`, so a box with no painter
looks almost right: only its square corners give it away.

`createNodeKindPreset({ id, kind, matches, shape, insert, properties })` bundles the four under one name: `kind`
and `matches` become the routing entry, `shape` the painter, `insert` a factory for `kind`, and `properties` the
entry. Stoat's box uses none of it, for two reasons. Its insert makes two nodes, the box and its label, where a
factory returns one node's data; so Stoat covers the `insert` dep instead, from `BoxInsert`. And one preset holding
a painter and an insert cannot be split into the halves described under "Shipping it".
[Node-kind traits](reference/05-input/14-presets.md#node-kind-traits) has the rules for two presets naming one
kind.

## A pose shape

Stoat's boxes are rects, so its feature brings no geometry. A node whose pose is some other shape needs two units. A
**pose descriptor** (`PoseDescriptor`, Chapter 24) tells the kit's rect-driven actions how to read and rewrite the pose,
through `getBounds`, `remapBounds`, `fromBounds`, and the rotation members; move, resize, rotate, picking, and the
selection chrome read a pose only through it. It goes to `<SceneCanvas poseDescriptor>`. A **pose composition**
(`PoseComposition`, Chapter 5) says how a parent's pose folds into its children's. It belongs to the scene, not the
canvas, so it is the `composition` option the scene is made with, as Chapter 45's 3D scene was. [Pose
descriptors](reference/03-the-scene/06-pose-descriptors.md) has both.

## Behaviors, actions, tools, deps

Each of these changes what input does, and each answers a different want:

| You want | Reach for | Why |
|---|---|---|
| Something new a person can do, from a key, a menu, or a button | An action | Every command is a registered action (Chapter 9), so a menu row, a toolbar button, and a key all run the same one. |
| A drag to mean something new while a mode of working is on | A tool | A tool is a list of bindings from gestures to actions, and handles nothing itself (Chapter 16). |
| An existing drag to be held, shaped, or refused | A behavior | The action stays the kit's, and the behavior is folded into each frame of it (Chapter 14). |
| An action to act on something the app owns | A dep | The action reads it by name when it runs (Chapter 10). To change what a kit action makes, cover its dep, never the action. |

Stoat's behavior since Chapter 14 holds a resized box to at least 60 by 40. Stoat gave it to the canvas until now
through `<SceneCanvas selectTool>`, a prop a feature cannot set. A preset has a role for each of the two drags
instead: `moveBehaviors` is folded into every move on the canvas, and `resizeBehaviors` into every resize, after the
canvas's own and in preset order:

```ts
--8<-- "stoat/src/steps/48-feature/authoring.ts:min-size"
```

```ts
--8<-- "stoat/src/steps/48-feature/authoring.ts:resize-behaviors"
```

The tool is Stoat's `BOX_TOOL`, unchanged. A package that ships tools also ships a **tool set** naming them, so that
an app's palette can include them by one value, as editing ships `SELECT_TOOLS` and `SHAPE_TOOLS` and path-tools
ships `RESHAPE_TOOLS`. The set is named for the palette group its tools sit in:

```ts
--8<-- "stoat/src/steps/48-feature/authoring.ts:box-tools"
```

A set names ids, not tools. Tools built by hooks come with a hook that builds them all, as path-tools'
`usePathToolsTools`; Stoat's is a plain value, which the preset's `tools` role mounts.

## Sources and strategies

Chapter 19 wrote a snap source for the connector's drag, and Chapter 47 deleted it with the connector. The feature
brings one for moving one box: the dragged box's center lands on another box's center.

```ts
--8<-- "stoat/src/steps/48-feature/centers.ts"
```

A move offers a source three probes of role `box`, at the dragged box's corner, its center, and its far corner,
measured with its stroke. This source answers the center probe only, and lists only `'move'` in `gestures`, so a
resize and the box tool never see it. Those probes measure the whole subject's box, so when several nodes move, the
center probe sits between them; the source reads the subject from `q.ids` and answers only when it is one box. Its reach is three times the canvas's default, as Chapter 19's was, and its id
must be unique on the canvas: two sources sharing one throw when a gesture begins.

Three more units act on content rather than input. A **layout strategy** (Chapter 23) places a container's children
from the node's `layout`, and saves as its key in the scene's `registry`, as Stoat's lane does. A **content handler**
(Chapter 27) turns pasted or dropped content into nodes, from a preset's `contentHandlers` or from
`registerContentHandler` for every canvas. An **export format** (Chapter 40) writes regions to a file. It belongs to
no canvas, so no preset carries one: the app calls `registerExportFormat` while it needs one, as Stoat's
`registerStoatExports` registers SVG and PDF.

## Renderer extensions

What the renderer draws with is registered for the whole page, never for one canvas (Chapter 39). A **paint kind**,
from `registerPaintKind` in `@weasel-js/paint-kinds`, is a fill drawn through a program of its own, with what an
editor needs: a label, a paint of the kind seeded from a color, and the one color it shows. A **shader program**
(`registerProgram`) draws a shader command, and an **effect** (`registerEffect`) is a pass over a group's own
pixels; both return a handle, and compile when a frame first draws with one. `registerMarker` from
`@weasel-js/stroke` adds an arrowhead a stroke's `markerEnd` can name.
[The renderer](reference/04-drawing/02-the-renderer.md) has each one's contract.

## Path-edit extensions

A **path-edit extension** (Chapter 24) adds to path edit without path edit knowing of it: marks drawn under the anchors,
points to press, a share of an anchor drag, and a rule every edit of the path keeps. A preset carries them in
`pathEdit`, and path-tools' fillet and curvature comb are two. [The extension
seam](reference/06-editing/08-paths.md#the-extension-seam) has the contract.

## Shipping it

**A preset for behavior a canvas turns on, a contribution for what attaches to a surface.** The two are not rivals:
a preset carries contributions in its `contributions` role, so a feature that needs both ships a preset holding its
entries. Some roles only one of them has:

| Only a preset has | Only a contribution has |
|---|---|
| Painters (`shapes`), routing, properties, and insert kinds | Views and view markers |
| Snap sources and move behaviors | Layers that take presses |
| Tools, and actions registered only for a tool | When its bindings are live (`eligibility`) |
| Content handlers, path-edit extensions, and components | Dep sources (`deps`), menus, `attach`, and frame hooks |
| Its place among presets (`includes`, `refines`) | The kit versions it was written against (`requires`) |

Stoat's feature attaches nothing to the surface, so it carries no contribution. One with a layer to press or work to
do each frame ships one, as measure's `createMeasurementsContribution` does.

**Settings as a schema.** A standing preference goes in the package's kit settings, a schema whose leaves default
to the constants the code falls back to; one run's setting goes in an action's `params`; one instance's goes in an
option of the function that builds the preset. A reach such as `CENTER_REACH_PX` is a hit radius, a leaf of the kit
settings' `targets` group. `BoxInsert` opens Stoat's whole preferences store for a new box's two colors, where a
shipped feature would declare only the leaves it reads.
[Kit settings](reference/15-extending/02-shipping-a-feature.md#kit-settings-and-a-prefs-schema-for-its-tunables)
shows one.

**Runtime and authoring halves in separate entries.** A *composer* is the app that makes a document, and a *player*
is the small distributable that only shows one. A player must not install the composer's editing, tools, chrome, or
preferences, so a feature that both plays and edits puts its two halves in separate packages or separate subpaths,
never one barrel. Stoat's feature does it with two modules, standing in for two subpaths. The runtime half is
painting and nothing else:

```ts
--8<-- "stoat/src/steps/48-feature/runtime.ts"
```

The authoring half is the rest, and it includes the runtime half, so a composer still turns on one preset:

```ts
--8<-- "stoat/src/steps/48-feature/authoring.ts:stoat-feature"
```

| Half | Module | Brings in |
|---|---|---|
| Runtime | `runtime.ts`, `stoatRuntime` | Stoat's painters and the font they draw titles in, and the kit's text painter |
| Authoring | `authoring.ts`, `stoatFeature` | The runtime half, editing's `insert` preset and resize behavior, the box tool and its options, the routing and properties entries, `BoxInsert` and Stoat's preferences, and the snap source |

One import crosses the line: the text painter's package, `@weasel-js/text-tools`, depends on `@weasel-js/editing`, so
a player on `stoatRuntime` installs editing too. Chapter 51 builds a player on this split.

**Public surface only.** A feature imports a package's root and documented subpaths, never an `/internal` or
`/test-seams` entry or anything marked `@internal`, and exports every type its own public declarations name.
[Public surface only](reference/15-extending/02-shipping-a-feature.md#public-surface-only) names the checks.

## The example

The example's app is a palette, a switch, a canvas, and the history beside it:

```tsx
--8<-- "stoat/src/steps/48-feature/Feature.tsx:tool-palette"
```

With Editing on, the palette lists the kit's Select and Lasso from `SELECT_TOOLS`, the feature's Box from
`BOX_TOOLS`, and the Hand from core's `VIEW_TOOLS`. With it off, the canvas mounts only the Hand, which `useToolFor`
makes active, since a canvas picks its starting tool only as it mounts; turning Editing back on makes Select active
again. With Editing off, the session it edits through turns read-only, so undo and
redo refuse, and the history is disabled. `document.ts` holds the three boxes, `centers.ts` the snap source, and
`Feature.css` the layout, in the theme's tokens. From step 47 the example imports, unchanged, `STOAT_PAINTERS` from
`drawBox.ts`, `BOX_TOOL` from `tools.ts`, `BOX_ROUTING` and `BOX_PROPERTIES` from `properties.ts`, `BoxInsert`,
`createBlankScene` from `document.ts`, `HistoryPanel`, the glyphs from `icons.ts`, and the theme from `theme.ts`.
The resize behavior's figures are Stoat's from Chapter 14, which step 47 passes to its canvas inline. From step 37
it imports `useSplit`, which fits the history beside the canvas. The example keeps nothing between visits.

## Testing the step

```tsx
--8<-- "stoat/src/steps/48-feature/Feature.browser.test.tsx"
```

The first test finds Work's fill at its center and neither of its colors at its pose's corner, so the feature's
rounded painter drew it, not the kit's plain rectangle. The second draws with the palette's Box and pins one Draw
box entry. The third drags Done to half the source's reach from Work's center and finds Done's fill where only a
box centered there reaches. The fourth drags Start's corner to a quarter of its size and finds its fill where only
a box held to 60 by 40 reaches. The fifth clears Editing, pins that Box leaves the palette, and pans by a box's
width to find Start's fill where the pan put it, in a frame only the runtime half painted. The sixth clears Editing,
finds the Hand active, pans with a drag, and finds Select active again once Editing is back. The seventh moves Work,
clears Editing, and finds that neither the history nor the undo key takes the move back until Editing is on again.
The last sends the seam to each end in a narrow frame and finds the canvas and the history inside it. Every point
comes from the document's poses, the view, and the source's reach.
