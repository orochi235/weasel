---
packages: [core, editing, prefs-schema, path-tools, text-tools, guides, diagram]
---

# 5.14 Presets

A **preset** is a `FeaturePreset` object: everything turning one behavior on for a canvas means, from the actions
it registers to the chrome it draws and the presets it brings along. `<SceneCanvas features>` takes a list of them.
A bare canvas renders its scene, keeps a selection nothing sets, and undoes and redoes whatever changed it; every
behavior beyond that is turned on by a preset. Nothing in core imports a preset's actions, so a canvas reaches only
the presets it is handed, and an app that does not import a preset does not ship its code.

`@weasel-js/core`'s root carries the types (`FeaturePreset`, `PresetBuild`, `PresetBuildContext`,
`CanvasPickers`, `PresetComponentProps`, `PresetNodeShape`, `FeatureBindingOptions`), the reflection functions
(`describePresets`, `isAtom`, `PresetDescription`), the node-kind helpers (`createNodeKindPreset`,
`nodeTraitsOf`), and the constants `BASELINE_ACTIONS`, `BASELINE_ACTION_IDS`, `PRESET_CHROME`, and
`PRESET_OWNED_CHROME`. Its `@weasel-js/core/presets` subpath carries core's two presets under short names, `view`
and `viewTools`. `@weasel-js/editing/presets` carries editing's presets under short names, with core's two beside
them as the same objects; `@weasel-js/editing`'s root carries the name table (`namedFeatures`, `FEATURE_PRESETS`,
`FEATURE_NAMES`, `FEATURE_ACTION_IDS`, `FeatureName`). React is a required peer of both packages (`>=18`). A preset
is plain data, but the `features` prop, a preset's `components`, and everything a canvas does with its presets
need React.

Contributions, their roles, and eligibility are [§5.13](13-contributions.md); tools and tool sets,
[§5.12](12-tools.md); actions, [§5.3](03-actions.md); move behaviors, [§5.8](08-behaviors.md); affordances and
selection chrome, [§5.15](15-affordances-and-chrome.md); the view and its navigation,
[§4.7](../04-drawing/07-the-view.md); render layers and slots, [§4.5](../04-drawing/05-render-layers-and-slots.md);
shape painters, [§4.6](../04-drawing/06-painters.md). What each editing preset's actions do is Part 6, linked from
the table under "Editing's presets". The guide teaches presets in
[Chapter 17](../../17-presets-and-contributions.md) and editing's in [Chapter 22](../../22-the-editing-presets.md).

## `FeaturePreset`

Every role is optional but `id`.

| Role | Shape | What it brings |
|---|---|---|
| `id` | `string` | Required. Unique per canvas: two different preset objects with one id on one canvas throw. `refines` names presets by it. |
| `label` | `string` | What a person calls it where one is listed. Absent, the id. |
| `actions` | `readonly Action[]` | Actions it registers, in this order. They are standard actions: `<SceneCanvas actions>` overrides and mutes them, and `tune` reaches them. |
| `toolActions` | `readonly Action[]` | Actions for tools, each registered only when a tool or binding on the canvas names it ([§5.12](12-tools.md#on-scenecanvas)). |
| `tools` | `readonly (ToolEntry<string> | Tool)[]` | Tools it mounts: a built-in by id, a tool set, or a `Tool` of its own. |
| `ambient` | `(options: FeatureBindingOptions) => Contribution` | Its ambient bindings: an always-live entry routing a gesture to its actions under any tool that does not claim the gesture itself. `FeatureBindingOptions` is `{ move?, rotate? }`, the `selectTool` options that configure them. |
| `moveBehaviors` | `readonly MoveBehavior<unknown>[]` | Behaviors folded into every move the presets' ambient bindings run, after the select tool's own ([§5.8](08-behaviors.md)). |
| `resizeBehaviors` | `readonly BoundsConstraint<Bounds>[]` | Constraints folded into every resize, after `selectTool.resize`'s own, through the `resizePolicy` dep the `resize` preset publishes ([§5.8](08-behaviors.md)). |
| `snapSources` | `readonly SnapSource[]` | Asked by every snap session on the canvas, after `<SceneCanvas snap.sources>` and the presets before it. |
| `layers` | `Readonly<Record<string, CustomLayerEntry>>` | Layers by slot, as `<SceneCanvas layers>` takes them: `grid` fills the grid slot, any other key adds a layer ([§4.5](../04-drawing/05-render-layers-and-slots.md)). |
| `chrome` | `readonly ChromeId[]` | Selection chrome drawn, and grabbable, only while it is on. |
| `chromeRules` | `VisibilityRules` | Default chrome-caps rules for its own chrome, under the consumer's `chromeVisibility`. |
| `pathEdit` | `readonly PathEditExtension[]` | What it adds to path edit: marks, grabbable parts, what an edit keeps true. Consulted in preset order. |
| `routing` | `readonly NodeRoutingEntry[]` | Node classifiers, tried ahead of the canvas's own `routing` ("Node-kind traits", below). |
| `insertNodeFactories` | `InsertNodeFactories` | Factories for the insert kinds it names. |
| `insertKinds` | `readonly string[]` | Kinds its `insert` dep builds with no factory. |
| `shapes` | `readonly (NodeShapeEntry | PresetNodeShape)[]` | Shape painters installed in the scene's own registry while the canvas runs it. `PresetNodeShape` is `{ painter, priority? }`. |
| `properties` | `readonly NodePropertiesEntry[]` | What a `SelectionPanel` given the same presets edits. |
| `contributions` | `readonly SurfaceContribution[]` | Entries installed beside `<SceneCanvas ambient>`, with every role they declare ([§5.13](13-contributions.md#scenecanvas-ambient)). They apply under a `tools` takeover too, except one whose id the takeover holds. |
| `components` | `readonly ComponentType<PresetComponentProps>[]` | Components rendered inside the canvas while it is on ("Components", below). |
| `contentHandlers` | `readonly ContentHandlerEntry[]` | Tried by ingestion beside the canvas's own `ingestion.handlers` and the registry's, all in `priority` order; the kit's own handlers arrive this way, through editing's `ingest` preset ([§5.20](20-content-arriving.md)). |
| `build` | `(ctx: PresetBuildContext) => PresetBuild` | Tools offered by id, and contributions, made from the canvas it runs on ("Roles built from the canvas", below). |
| `selection` | `SelectionFactory` | What builds the canvas's own selection api. |
| `selectionChrome` | `SelectionChrome` | What draws the `selectionOverlay` slot and says where a press grabs it. |
| `refines` | `readonly string[]` | Ids of presets whose actions, and those of every preset they include, this one's register ahead of, so that where both bind one gesture this one's is tried first. A preset named here that is not on is ignored. |
| `includes` | `readonly FeaturePreset[]` | Presets it turns on with itself, placed ahead of it, except one it `refines`. |

### Combining roles across presets

A canvas runs its presets in one order ("Order", below), and each role combines across them by one of these rules:

| Role | Across presets |
|---|---|
| `actions`, `resizeBehaviors`, `snapSources`, `pathEdit`, `contentHandlers`, `contributions` | Concatenated in preset order. |
| `toolActions`, `components`, `build` | Each value once, in preset order. |
| `insertKinds` | Their union. |
| `ambient` | One entry per preset, in preset order. Every preset's `moveBehaviors` are appended to the `move` options each one is handed. |
| `tools` (a `Tool`), `build`'s `tools` | By tool id, settled by refinement ("Settling a key", below). |
| `layers` | By slot, settled by refinement. A slot `<SceneCanvas layers>` names, `null` included, keeps the consumer's. |
| `chromeRules` | By chrome id, settled by refinement, under the consumer's `chromeVisibility`. |
| `chrome` | Their union. Each id in `PRESET_OWNED_CHROME` that no enabled preset lists is hidden with `never`, which also takes it out of hit-testing. |
| `selection`, `selectionChrome` | One per canvas, settled by refinement. With none, the canvas keeps a selection no input writes, and the `selectionOverlay` slot paints nothing. `<SceneCanvas selection>` replaces the factory's. |
| `routing`, `properties` | By name, the same value once, a different one throws. A name the consumer gives keeps the consumer's. |
| `insertNodeFactories` | By kind, the same factory once, a different one throws. The consumer's `insertNodeFactories` wins a kind. |
| `shapes` | Each painter once; one painter at two priorities throws. |

### Settling a key

Where presets give values by key (a tool id, a layer slot, a chrome id, the one selection factory), presets giving
one key the same value agree. Of two giving it different values, the one refining the other wins; two where neither
refines the other throw, even when a third preset agreeing with one of them refines the other. One preset giving
one key two different values, as its `build` and its own `tools` can, throws. The error names both presets and
says to leave one out or name the other in `refines`.

## Order

A canvas takes the presets in `features`, pulls in every `includes` at any depth, and keeps each preset once. The
result is ordered so that actions register in it:

- **Each preset follows what it includes**, and goes ahead of the presets it `refines` and everything those
  include. Ties keep the order given.
- **`refines` wins a disagreement with `includes`.** An include its includer refines is not placed ahead of it.
- **Refining a preset refines what it includes.** A preset naming `move` in `refines` is placed ahead of anything
  `move` includes as well.
- **These throw:** two different presets with one id; a `refines` cycle; and a refinement no placement can honor,
  where `includes` would have to place the refined preset first.

An action registered earlier is tried first where two bind one gesture, which is what `refines` is for: `resize`
refines `move`, because a resize handle sits over the selected body and `move`'s binding matches a drag there too.

## Bundles and atoms

A preset holding only `actions`, built-in `tools` (ids or sets), and `includes` is a **bundle**: pure grouping,
whose parts work on their own and can be turned on one at a time. A preset holding any other role, or a `Tool` of
its own in `tools`, is an **atom**: its parts only work together. `refines` counts as such a role.

```ts
function isAtom(preset: FeaturePreset): boolean
```

A role counts as given when it is an array or plain object with something in it, or any other value that is
present. Every key of `FeaturePreset` is classed as a name, a bundle role, or an atom role in one record, so a role
added to the type fails to compile until it is classed.

## On `<SceneCanvas>` { .react }

`features?: readonly FeaturePreset[]`. A canvas with none mounts no tools, registers no standard actions or their
keys, and has no clipboard, no drop or paste, and no selection chrome; its dispatcher is still mounted, so bindings
a consumer adds work. Undo and redo are registered whatever the presets (`BASELINE_ACTIONS`).

- **Preset objects, not names.** A string in `features` throws, naming `namedFeatures` as the way to look one up.
- **Keyed on the entries, not the array.** An inline `features={[presets.draw, pathTools.pathTools]}` does not
  re-derive the presets every render.
- **Navigation is the `view` id.** The canvas turns on its viewport pan, zoom, and touch-zoom actions and edge pan
  only while a preset with id `'view'` is on. A `viewport` prop configuring anything else without it warns once in
  development; `recenter`, `inertia`, and a `false` value are read either way.
- **`selectTool.rotate === false`** keeps every preset's actions but drops each preset's ambient `rotate`
  bindings and the `selection.rotation-handle` chrome id.
- **Actions register** as the baseline, then the presets' `actions` in preset order (an id a preset registers
  replaces the baseline's), then each of core's tool-driven actions (`viewport.dragPan`) and the presets'
  `toolActions` that some tool, ambient entry, or contribution on the canvas binds. So `defaultTools={['hand']}`
  drags the view without `view`.

### Components

```ts
interface PresetComponentProps {
  readonly scene: Scene<unknown, string, unknown>;
  readonly canvasRef: MutableRefObject<HTMLElement | null>;
  readonly paintsInto: boolean;
  readonly canvas: PresetBuildContext;
}
```

The canvas renders each preset component once, after its own deps and before its children, for a part that needs
React and the mounted canvas. `paintsInto` says whether the canvas paints into an element the host owns
(`paintInto`). A dep source a component publishes sits over the canvas's own and under any its children publish.
Each component keeps one React key for as long as it lives, so turning off a preset ahead of it does not remount
it.

## Roles built from the canvas

### `build`

```ts
build?: (ctx: PresetBuildContext) => PresetBuild

interface PresetBuild {
  readonly tools?: Readonly<Record<string, Tool>>;
  readonly contributions?: readonly SurfaceContribution[];
}
```

`build` is not a hook. The canvas calls it once per canvas and preset, and again only when `toolOptions` changes;
everything else the context gives is read live through it, so a tool built once reads the canvas as it is when a
gesture runs. Turning one preset on or off runs no other preset's `build` again.

- **Tools are offered, not mounted.** A tool in `PresetBuild.tools` mounts when a preset's `tools` names its id
  (alone or in a set), when `<SceneCanvas defaultTools>` does, or when a `tools` patch sets it `true`
  ([§5.12](12-tools.md#on-scenecanvas)). Two presets offering one id different tools are settled by refinement,
  weighed together with every preset's own `Tool`s.
- **Contributions** install as `contributions` do, after every preset's `contributions`.

| `PresetBuildContext` member | Shape | Answers |
|---|---|---|
| `scene()` | `=> Scene<unknown, string, unknown>` | The scene the canvas draws. |
| `adapter()` | `=> SceneCanvasAdapter<unknown, string, unknown>` | The adapter the canvas's tools and actions drive. |
| `poseDescriptor()` | `=> PoseDescriptor<unknown>` | The canvas's pose descriptor. |
| `pick` | `CanvasPickers` | The canvas's pickers, below. |
| `toolOptions` | `SceneCanvasToolOptions` | `<SceneCanvas toolOptions>`, stable while its entries' fields are: arrays and plain objects compare by contents, anything else by identity, so an inline `toolOptions={{ lasso: { mode } }}` rebuilds nothing. |
| `selection()` | `=> SelectionApi` | The canvas's selection. |
| `selectTool()` | `=> SceneCanvasSelectTool<unknown> & { extendClickLocked?: () => boolean }` | `<SceneCanvas selectTool>`, with `extendClickLocked` set while a path's anchors are edited. |
| `requestRedraw()` | `=> void` | Asks for a frame, for a tool whose preview changes between pointer events. |
| `insertNodeFactories()` | `=> InsertNodeFactories | undefined` | The presets' factories, then the `insertNodeFactories` prop by kind. |

| `CanvasPickers` member | Shape | Answers |
|---|---|---|
| `everyIn(world, viewId?)` | `=> string[]` | Every id under `world` a press routed to `viewId`'s view (the surface's, absent) lands on, back to front. |
| `bestIn(world, viewId?)` | `=> string | null` | The one id a bare press there settles on. |
| `between(from, to)` | `=> readonly string[]` | The nodes a range press from `from` to `to` covers, walking the scene as this canvas paints it. |
| `boundsOf(id, viewId?)` | `=> Bounds | null` | `id`'s world box as the chrome draws it in the view `viewId` names (the surface's, absent). |
| `reachable(id)` | `=> boolean` | Whether `id` takes hits, so a region select may take it. |
| `targetOf(id)` | `=> string` | The node a hit on `id` selects, inside the entered group, as a click picks. |
| `alphaOf()` | `=> ((id: string) => number) | undefined` | The composed paint alpha where the canvas fades anything, so a region select passes over what paints at zero; absent, everything paints whole. |
| `lodFor(view?)` | `=> ScenePickSourceOptions['lod']` | What `view` (the surface's, absent) draws each node as, so a region select takes a group drawn as one box as one item; `undefined` for a view that is not the canvas's own. |

### `selection` and `selectionChrome`

```ts
type SelectionFactory = (store: SelectionStore, options: () => SelectionOptions) => SelectionApi
```

A `SelectionFactory` builds the selection api a canvas's tools and actions write through, over the scene's
selection store, reading `options()` live. It is not a hook: a canvas calls it once per store and re-renders on the
store's changes itself. Editing's `selection` preset gives `createSelection`, which answers clicks by the options
passed as `<SceneCanvas selection>`. `selectionChrome` takes a `SelectionChrome`; editing's `selectionChrome`
preset gives its own. Both are one per canvas ("Combining roles across presets", above).

## Node-kind traits

`routing`, `insertNodeFactories`, `insertKinds`, `shapes`, and `properties` teach a canvas node kinds, each handed
to the trait's owner while the preset is on. Painters register in the canvas's scene's own registry
(`nodeShapesOf(scene)`), so another scene does not paint with them, and each canvas holds its own registrations,
so another canvas of the same scene keeps a painter this one lets go of. A tool whose every insert names a kind no
factory and no preset's `insertKinds` builds is left off the canvas.

| Function | Signature | Does |
|---|---|---|
| `nodeTraitsOf` | `(features: readonly FeaturePreset[] | undefined, base?: NodeTraitBase) => NodeTraits` | The same reading `<SceneCanvas features>` makes, for a panel or a 3D host given the canvas's presets: `{ routing, properties, insertNodeFactories, shapes }`. `base` takes `routing` (unset: `inferredNodeRouting`), `properties` (unset: `inferredNodeProperties`), and `insertNodeFactories`. With the base's list unset, a preset's entry replaces the default of its name. |
| `createNodeKindPreset` | `(spec: NodeKindPresetSpec) => FeaturePreset` | A preset teaching one kind under one name: `kind` and `matches` become a routing entry, `shape` a painter, `insert` the factory for `kind`, and `properties` an entry named `kind`. Every other `FeaturePreset` role passes through. |

Two routing entries of one name are the same value when they share `matches`; two properties entries, when they
share `schema` and `settle`.

## Core's presets

From `@weasel-js/core/presets`, conventionally imported as `import * as corePresets`:

| Export | `id` | Holds |
|---|---|---|
| `view` | `view` | The actions `viewport.touchZoom` and `viewport.dragPan`; an ambient entry panning the view on a middle-button drag under any tool, with any modifier held; and includes `viewTools`. Its id is what turns on the canvas's navigation ("On `<SceneCanvas>`", above). |
| `viewTools` | `tools:view` | The hand tool, by `VIEW_TOOLS`. A bundle. |

| Constant (root) | Value |
|---|---|
| `BASELINE_ACTIONS` | Undo and redo, which every canvas registers whatever its presets. |
| `BASELINE_ACTION_IDS` | Their ids. |
| `PRESET_CHROME` | The selection chrome each core-owned part turns on: `outline` is `['selection.outline']`, `resize` is `['selection.resize-handles']`, `rotate` is `['selection.rotation-handle']`. Kept apart from the presets, so hiding a preset's chrome does not load its actions. |
| `PRESET_OWNED_CHROME` | Every id in `PRESET_CHROME`. |

## Editing's presets

From `@weasel-js/editing/presets`, conventionally imported as `import * as presets`; `delete` is a reserved word,
so it is `presets.delete` or `import { delete as del }`. The export name is the `id` except where the table says
otherwise. "Kind" is bundle or atom.

| Export | Kind | Includes | Brings | Part 6 |
|---|---|---|---|---|
| `selection` | atom | | The `selection` factory, `createSelection`. Every editing preset that writes the selection includes it. | [§6.1](../06-editing/01-selecting.md) |
| `selectionChrome` | atom | `selection` | The `selectionChrome` drawing the `selectionOverlay` slot. | [§5.15](15-affordances-and-chrome.md) |
| `select` | atom | `selection`, `selectTools` | Area select, lasso select, and clearing on an empty click; through `build`, a contribution entering a group on a double-click (picking with the select tool's own picker) and leaving it on Escape. | [§6.1](../06-editing/01-selecting.md) |
| `outline` | atom | `selectionChrome` | `PRESET_CHROME.outline`. | [§5.15](15-affordances-and-chrome.md) |
| `pick` | bundle | `select`, `outline` | | [§6.1](../06-editing/01-selecting.md) |
| `move` | atom | `selection` | Move and clone, and an ambient entry binding a drag on a body to them under any tool that does not claim the drag. | [§6.2](../06-editing/02-transforming.md) |
| `resize` | atom | `selectionChrome` | The resize action, its handles (`PRESET_CHROME.resize`) and their ambient bindings, and the resize-policy dep. Refines `move`. | [§6.2](../06-editing/02-transforming.md) |
| `rotate` | atom | `selectionChrome` | The rotate action, its handle (`PRESET_CHROME.rotate`) and its ambient binding, configured by `selectTool.rotate`. Refines `move`. | [§6.2](../06-editing/02-transforming.md) |
| `transform` | bundle | `resize`, `rotate` | | [§6.2](../06-editing/02-transforming.md) |
| `escape` | bundle | `selection` | Deselect, and canceling the gesture in flight. | [§6.1](../06-editing/01-selecting.md) |
| `contextMenu` | bundle | `selection` | The context-menu action. | [§5.21](21-menus-on-a-canvas.md) |
| `selectAll` | bundle | `selection` | Cmd/Ctrl+A. | [§6.1](../06-editing/01-selecting.md) |
| `duplicate` | bundle | `selection` | Duplicate, and repeating the last transform. | [§6.2](../06-editing/02-transforming.md) |
| `delete` | bundle | `selection` | Deleting the selection. | [§6.5](../06-editing/05-clipboard-duplicate-and-delete.md) |
| `group` | bundle | `selection`, `insert` | Group and ungroup. | [§6.3](../06-editing/03-arranging.md) |
| `nudge` | bundle | `selection` | The four arrow-key nudges. | [§6.2](../06-editing/02-transforming.md) |
| `style` | bundle | `selection` | Fill and stroke, their opacities, the stroke's width, and a path's vertex colors. | [§6.4](../06-editing/04-style.md) |
| `clipboard` | bundle | `insert` | Cut, copy, paste, and pasting copied nodes. | [§6.5](../06-editing/05-clipboard-duplicate-and-delete.md) |
| `edit` | bundle | `escape`, `contextMenu`, `selectAll`, `duplicate`, `delete`, `group`, `nudge`, `style`, `clipboard` | | |
| `flip` | bundle | `selection` | Flipping the selection. | [§6.2](../06-editing/02-transforming.md) |
| `reorder` | bundle | `selection` | Bringing forward and sending backward. | [§6.3](../06-editing/03-arranging.md) |
| `align` | bundle | `selection` | Aligning edges and centers. | [§6.3](../06-editing/03-arranging.md) |
| `distribute` | bundle | `selection` | Distributing across or down. | [§6.3](../06-editing/03-arranging.md) |
| `swap` | bundle | `selection` | Trading two selected nodes' places. | [§6.3](../06-editing/03-arranging.md) |
| `arrange` | bundle | `flip`, `reorder`, `align`, `distribute`, `swap` | | [§6.3](../06-editing/03-arranging.md) |
| `booleans` | atom | | The `booleansAdapter` dep over the canvas's path leaves, which the pathfinder actions and path-tools' shape builder work through. | [§6.7](../06-editing/07-booleans.md) |
| `pathfinder` | bundle | `selection`, `booleans` | The pathfinder booleans and making a live boolean group. | [§6.7](../06-editing/07-booleans.md) |
| `insert` | atom | `selection` | The `insert` dep, the kit's insert kinds, and as `toolActions` the actions a tool inserting a node binds. Every tool that makes a node needs it on. | [§6.6](../06-editing/06-making-shapes.md) |
| `ingest` | atom | `insert` | The ingest action and the kit's content handlers: images, SVG, copied nodes, and whatever `ingestion.handlers` accept, on Cmd/Ctrl+V or an OS drop. | [§5.20](20-content-arriving.md) |
| `selectToolsOffered` (`toolkit:select`) | atom | `selection` | Offers `select` and `lasso` by id through `build`, with their actions as `toolActions`. | [§6.1](../06-editing/01-selecting.md) |
| `shapeToolsOffered` (`toolkit:shape`) | atom | `insert` | Offers `rect`, `ellipse`, `line`, `polygon`, and `star` by id through `build`, each given `toolOptions.insert`. | [§6.6](../06-editing/06-making-shapes.md) |
| `selectTools` (`tools:select`) | bundle | `selectToolsOffered` | Mounts `SELECT_TOOLS`. | [§6.1](../06-editing/01-selecting.md) |
| `shapeTools` (`tools:shape`) | bundle | `shapeToolsOffered` | Mounts `SHAPE_TOOLS`. | [§6.6](../06-editing/06-making-shapes.md) |
| `draw` | bundle | core's `view`, `select`, `outline`, `resize`, `rotate`, `move`, `edit`, `arrange`, `pathfinder`, `ingest`, `selectToolsOffered`, `shapeToolsOffered` | Every kit behavior. The shape tools are offered, not mounted: mount them with `shapeTools` or `defaultTools`. | |

- **With `clipboard` and `ingest` both on, `ingest` answers Cmd/Ctrl+V alone.** `clipboard`'s paste-event action
  pastes only nodes a kit canvas copied; `ingest` takes those too, and every OS drop.
- **`draw` does not edit paths.** Path editing is path-tools' (below).

## A package's presets

Other packages ship presets the same way. Each is a `FeaturePreset` or a function returning one:

| Package | Import path | Presets |
|---|---|---|
| path-tools | `@weasel-js/path-tools/presets` | `pathTools` (every family but Drape and handle snapping), `paths`, `pathEdit`, `pathCommands`, `anchorKeys`, `outlines`, `anchorSelection`, `addExtremes`, `bridge`, `constraints`, `curvatureComb`, `fairing`, `fillet`, `handleLocks`, `handleSnap`, `knead`, `pathEffects`, `pathStructure`, `poise`, `reach`, `resample`, `sand`, `segmentType`, `snip`, `spiro`, `tug`, `warp` ([§6.8](../06-editing/08-paths.md)) |
| path-tools | `@weasel-js/path-tools` | `createDrapePreset`, `createHandleSnapPreset`, `createCurvatureCombPreset`, `createPoisePreset`, `createConstraintsPreset`, `createFilletPreset`, `createPathStructurePreset` |
| text-tools | `@weasel-js/text-tools/presets` | `text`, `textTools`, `whiteboard` ([§6.10](../06-editing/10-text-on-a-canvas.md)) |
| text-tools | `@weasel-js/text-tools` | `createTextPreset`, `createTextToolsPreset` |
| guides | `@weasel-js/guides` | `createGridPreset`, `createSpacingHintsPreset` ([§6.11](../06-editing/11-placement-aids.md)) |
| diagram | `@weasel-js/diagram` | `createReorderPreset`, `createClusterReorderPreset` ([§10.3](../10-other-spaces/03-diagrams.md)) |

## Presets as data

```ts
function describePresets(sources: Readonly<Record<string, readonly FeaturePreset[]>>): PresetDescription[]
```

`describePresets` (core) lists every preset reachable from `sources`, keyed by the package that ships them, with
includes followed, once each, each after the presets it includes. A preset listed by two packages is the first's,
and one reached only by inclusion is credited to the package that lists it, else to its includer's. Two different
presets sharing an id throw, as on a canvas.

| `PresetDescription` field | Shape | Holds |
|---|---|---|
| `id` | `string` | The preset's id. |
| `label` | `string` | Its `label`, else its id. |
| `package` | `string` | The package that ships it, as `describePresets` was told. |
| `atom` | `boolean` | `isAtom(preset)`. |
| `actions` | `readonly string[]` | Its own action ids, in registration order. |
| `tools` | `readonly string[]` | Its own tools' ids: built-ins with their sets opened, then tools of its own. |
| `includes` | `readonly string[]` | The ids of the presets it includes. |

`PresetDescription` is declared in `@weasel-js/prefs-schema`, so a tool that lists or rearranges presets reads it
without core; core re-exports it. prefs-schema's other contents are [§12.1](../12-settings/01-schemas.md).

Editing's root keys the kit's presets by name:

| Name | Shape | Holds |
|---|---|---|
| `FEATURE_PRESETS` | `{ [name]: FeaturePreset }` | Each kit preset by name, core's view presets and editing's, each after the presets it includes. Each name is the preset's id. |
| `FeatureName` | `keyof typeof FEATURE_PRESETS` | A kit preset's name. |
| `FEATURE_NAMES` | `readonly FeatureName[]` | Every name, in that order. |
| `namedFeatures(...names)` | `(...names: readonly FeatureName[]) => FeaturePreset[]` | The presets for the names, in order: `namedFeatures('pick', 'move')` is `[presets.pick, presets.move]` and means exactly what passing those objects means. An unknown name throws. |
| `FEATURE_ACTION_IDS` | `Readonly<Record<FeatureName, readonly string[]>>` | The action ids each preset registers itself, leaving out those of the presets it includes. |
| `KIT_STANDARD_ACTIONS` | `readonly Action[]` | Every kit-standard action once ([§5.3](03-actions.md)). |

## Only what is imported ships

A preset is an exported object, and a canvas reaches only the presets it is handed, so a bundler drops every preset
an app does not import, with the actions, tools, and components it would bring. editing's manifest declares
`"sideEffects": false`; core's names only its CSS and its mesh entry.

These load every kit preset, or every preset of a package, whatever the app names:

- **`namedFeatures` and `FEATURE_PRESETS`.** Import the objects to carry only those.
- **A `/presets` entry** (`@weasel-js/editing/presets`, `@weasel-js/path-tools/presets`): each one's doc comment
  says importing the entry loads every preset's actions.

`PRESET_CHROME` lives apart from the presets so that code hiding a preset's chrome does not load the preset's
actions.

## Read from

`packages/core/src/canvas/SceneCanvas/`: `features.ts`, `presetBuild.ts`, `presetMerge.ts`, `presetOrder.ts`,
`presetTraits.ts`, `usePresetTraits.ts`, `PresetComponents.tsx`, `describePresets.ts`, `nodeTraits.ts`,
`useCanvasTools.ts` (`useEnabledFeatures`, the action order), `useSceneStandardActions.ts` and
`useViewportWithoutView.ts` (the `view` id), `useSceneChrome.ts`, `props.ts` (`features`), `builtinToolSets.ts`,
and `presets/` (`index.ts`, `baseline.ts`, `chrome.ts`, `toolDriven.ts`, `view.ts`, `viewTools.ts`);
`packages/core/src/core/selection/selectionContract.ts`; `packages/core/src/tools/builtin/hand/createDragPanContribution.ts`;
`packages/core/src/import-shims/presets.ts`; `packages/core/src/barrel/renderer.ts`; `packages/core/package.json`;
`packages/editing/src/presets/` (`select.ts`, `selection.ts`, `selectionChrome.ts`, `transform.ts`, `edit.ts`,
`arrange.ts`, `pathfinder.ts`, `booleans.ts`, `ingest.ts`, `insert.ts`, `composites.ts`, `tools.ts`),
`packages/editing/src/presets.ts`, `namedPresets.ts`, `index.ts`, and `selection/useSelection.ts`;
`packages/editing/package.json`; `packages/prefs/prefs-kernel/src/presets.ts`; `packages/path-tools/src/presets.ts` and
`index.ts`; `packages/text-tools/src/presets.ts`; `packages/guides/src/grid/index.ts` and `spacingHints/index.ts`;
`packages/diagram/diagram/src/index.ts` (2026-12-12).

Not yet covered here, and still to be read from the source: what each editing preset's `components` publish
(`ResizePolicyDeps`, `InsertDeps`, `RegionSelectDeps`, `BooleansDeps`), and how `chromeRules` combine with the
consumer's `chromeVisibility` ([§5.15](15-affordances-and-chrome.md)).
