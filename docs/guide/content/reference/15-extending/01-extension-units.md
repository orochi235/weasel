---
packages: [core]
---

# 15.1 Extension units

An **extension unit** is one thing an app or a package adds to the kit: a node kind, an action, a paint kind, an
export format. Each is a value of a type the kit declares, handed to the kit through a registering call, a prop, or
a preset role. This page is the index of those seams, grouped by what is being added: for each unit, the type to
implement, the call that installs it, and the page that documents it in full.

Most units are installed through `@weasel-js/core`. Its root carries the scene, canvas, input, and edit seams, and
re-exports `@weasel-js/routing`'s action, tool, and dep seams. React is a required peer of core, so everything
imported from core's root needs it, although a registering function such as `registerNodeShape` or
`registerContentHandler` uses no React itself. The units that live outside core come from their own packages:

| Package | Units | React |
|---|---|---|
| `@weasel-js/routing` | Actions, tools, deps (the types and `defineAction`, `defineTool`, `createDepRegistry`) | Root: none. `/react` (`useAction`, `useDepSource`) needs it; React is routing's optional peer. |
| `@weasel-js/renderer` | Shader programs, effects, paint draw kinds | None |
| `@weasel-js/paint-kinds` | Paint kinds | Root: none. `/react` needs it, as an optional peer. |
| `@weasel-js/stroke` | Markers | None |
| `@weasel-js/export` | Export formats | Its own code uses none, but it imports core's root, which does. |
| `@weasel-js/quantity` | Display kinds, units | None |
| `@weasel-js/prefs-schema` | Custom pref kinds (`registerPrefKind`) | None |
| `@weasel-js/icons` | Icon tables | Root: none. `/react` (`IconRegistryProvider`) needs it. |
| `@weasel-js/cursor` | Cursor glyphs (authored, not registered) | None |
| `@weasel-js/modes` | Modes | Root: none. `/react` needs it, as an optional peer. |
| `@weasel-js/path-tools` | Path-edit extensions (the shipped ones; the type is core's) | Required peer |
| `@weasel-js/hud` | HUD widgets | Its own code imports none, but it imports core's root, which does. |
| `@weasel-js/ui-logic` | Headless components | None |
| `@weasel-js/labkit` | Lab capabilities and chrome contributions | Required peer |

[§1.2](../01-orientation/02-packages.md) maps what each package needs.

How several units ship together as one feature (presets, contributions, frame hooks, version requirements, and the
split between runtime and authoring halves) is [§15.2](02-shipping-a-feature.md). Every registry
listed by scope and rule is [§15.3](03-the-registry-catalog.md), and registries as a mechanism,
including what happens when an id is taken, are [§2.3](../02-foundations/03-registries.md). A preset, the usual
carrier for a canvas's units, is [§5.14](../05-input/14-presets.md); a contribution, [§5.13](../05-input/13-contributions.md).

**Two answers to a taken id.** Op factories, shader programs, and effects are built on `ExtensionRegistry`;
node shapes and content handlers keep their own stores under the same rule. Each throws `ExtensionConflictError`
when a different value is registered under an id it holds, unless `replace` is passed. A registry built on a reflectable store (paint kinds, markers, export
formats, display kinds, units) stacks the new value over the old: it goes live, and its disposer uncovers what it
displaced. A module-level `register…` function answers for every canvas on the page and returns a disposer, except
`registerProgram` and `registerEffect`, which return a handle.

## Nodes and geometry

| Unit | Implement | Register with | Page |
|---|---|---|---|
| A node kind's painter | `NodeShapeEntry` (`id`, `matches`, `paint`; optional `silhouette`, `ink`, `bounds`, `drawnBounds`, `outline`, `ladder`, and the rest) | `registerNodeShape(painter, { priority?, replace? })` for every scene, `nodeShapesOf(scene).register(…)` for one scene, or `FeaturePreset.shapes` for one canvas | [§4.6](../04-drawing/06-painters.md#node-shapes) |
| A node kind's routing trait | `NodeRoutingEntry` (`name`, `matches(data, node?)`) | `<SceneCanvas routing>`, `FeaturePreset.routing`, or `createNodeRouting().register(entry)` | [§5.16](../05-input/16-picking.md#routing-traits) |
| A node kind's properties | `NodePropertiesEntry` (`name`, `schema`, optional `settle`) | `FeaturePreset.properties`; `SelectionPanel`'s `properties` prop; or `createNodeProperties().register(entry)` | [§11.7](../11-app-chrome/07-components-bound-to-a-scene.md) |
| A node kind's insert | `InsertNodeFactory`, `(bounds: Rect, extras) => InsertedNode | null` | `<SceneCanvas insertNodeFactories>` by insert kind, or `FeaturePreset.insertNodeFactories` | [§5.4](../05-input/04-deps-dependencies.md#overriding-a-dep), [§6.6](../06-editing/06-making-shapes.md) |
| All four under one name | `NodeKindPresetSpec` (`kind`, `matches`, `shape?`, `insert?`, `properties?`, and any other `FeaturePreset` role) | `createNodeKindPreset(spec)`, then `<SceneCanvas features>` | [§5.14](../05-input/14-presets.md#node-kind-traits) |
| A pose shape | `PoseDescriptor<TPose, TNode>` (`getBounds`, `remapBounds`, `fromBounds`; optional `translate`, `lerp`, `axes`, rotation members, `forNode`) | `<SceneCanvas poseDescriptor>`, or `usePoseDescriptorDepSource(descriptor)` outside a canvas | [§3.6](../03-the-scene/06-pose-descriptors.md) |
| How a pose composes | `PoseComposition<TPose>` (`compose`, `decompose`, `closure`, optional `scroll`) | The scene's `composition` option; `loadScene(json, { composition })` | [§3.5](../03-the-scene/05-poses-and-frames.md#composition) |
| Derived geometry | `DerivePoseFn` and `DerivePathFn`, `(node, deps) => TPose | null` and `(node, deps) => Path | null` | A node's `derivePose`, `derivePath`, and `dependsOn`; for saving, a key in the scene `registry`'s `derivePose` or `derivePath` table | [§3.7](../03-the-scene/07-derived-nodes.md#saving-a-derivation) |

`createNodeKindPreset` makes `kind` and `matches` a routing entry, `shape` a painter, `insert` the factory for
`kind`, and `properties` an entry named `kind`:

```ts
const star = createNodeKindPreset({
  id: 'app.star',
  kind: 'star',
  matches: (data) => (data as StarData).kind === 'star',
  shape: { id: 'app.star', matches: (n) => isStar(n.data), paint: (n, pose) => starCommands(n, pose) },
  insert: (bounds) => ({ data: { kind: 'star', points: 5 }, pose: bounds }),
});
<SceneCanvas scene={scene} features={[star]} />;
```

- **A painter in a scene's registry paints nothing in another scene.** Presets register their painters in
  `nodeShapesOf(scene)`; `registerNodeShape` registers in `defaultNodeShapes`, which every scene falls back to.
- **A `'normal'` painter loses to the built-ins that claim by data.** Pass `priority: 'high'` to go ahead of them.
- **The rect-driven actions read a pose only through its descriptor.** Move, resize, rotate, picking, and the
  selection chrome need `getBounds`, `remapBounds`, and `fromBounds`; rotation needs `getRotation`,
  `supportsRotation`, and `withRotation`, and without `withRotation` the rotate action leaves the pose alone.
- **The composition is the scene's, not the canvas's.** `UseSceneOptions` requires it when `TPose` does not extend
  `RectPose`; a live `Scene` keeps the one it was made with.
- **A derivation saves by key.** `toJSON` throws on a node whose function is in no table of the scene's
  `SceneRegistry`, which `createScene({ registry })` and `loadScene(json, { registry })` take. `clipFromPose`,
  `copiesFromPose`, and `layout` ride the same registry.

## Drawing and hits

| Unit | Implement | Register with | Page |
|---|---|---|---|
| A render layer | `RenderLayer<TData>` (`id`, `label`, `draw`; optional `space`, `deps`, `hitTest`, `subscribe`, `effects`, `retain`, `tiles`, and the rest) | A custom entry in `<SceneCanvas layers>` (`{ layer, after?, before? }`); `registerLayer(layer)` on the canvas ref; or `SurfaceContribution.layers` | [§4.5](../04-drawing/05-render-layers-and-slots.md) |
| An affordance | `Affordance` (`id`, `regions(state)`; optional `regionsAt`, `decorate`), each region an `AffordanceRegion` | `composeAffordanceLayer(id, label, affordances)`, registered as a layer | [§5.15](../05-input/15-affordances-and-chrome.md) |

- **Custom slots.** Any key of the `layers` map that is not a standard slot holds a `CustomLayerEntry`. `after` and
  `before` name a standard slot or another custom key; with neither, the entry goes above every standard slot.
  Both throws ([§4.5](../04-drawing/05-render-layers-and-slots.md#custom-entries)).
- **Caching.** A layer with `deps` draws again only when one of them changes under `Object.is`. A screen-space
  layer that reads `view` or `dims` must list them
  ([§4.5](../04-drawing/05-render-layers-and-slots.md#command-caching)).
- **Hit-testing.** A layer's `hitTest` returns a `LayerHit` or `null`. Registered layers are asked topmost first,
  ahead of view markers and the kit's chrome; a tool's `overlay` layers are never asked
  ([§4.5](../04-drawing/05-render-layers-and-slots.md#hit-testing-a-layer)).
- **Naming a target.** A layer's hit reaches bindings as an `AffordanceHit` of kind `` `layer:${layerId}` `` and
  owner the layer id, through `layerAffordance`. That holds for an affordance list too: registered as a layer, a
  press on any of its regions reports the layer's kind, and the region's `hitKind` is not carried; the region's
  `bind()` scratch arrives as the hit's `payload`. A binding names the hit with `target: 'affordance:<kind>'` or
  `{ kindOf }` over a `TargetPredicate` built with `hitPredicate`
  ([§5.5](../05-input/05-bindings.md#target-predicates)). A contribution's `claimed` eligibility names it by owner
  ([§5.13](../05-input/13-contributions.md)).
- **Regions.** A region's shape is `'point'`, `'rect'`, `'annulus'`, or `'outline'`, in the frame of its
  `targetId`'s bounds; the framework applies rotation and zoom for paint and hit-test alike. `strength:
  'exclusive'` reaches the dispatcher only through `composeAffordanceLayer`.

## Input

| Unit | Implement | Register with | Page |
|---|---|---|---|
| An action | `Action` (`id`, `label`, `invoker`; optional `requires`, `defaultBinding`, `eligible`, `enabled`, `params`, and the rest), typed by `defineAction(action)` | `useAction(action)` or `ActionsRegistry.register(action)`; `useCommand(id, label, run, options?)` for an immediate one; `FeaturePreset.actions`; a contribution's or tool's `actions` | [§5.3](../05-input/03-actions.md) |
| A behavior | `ActionBehavior` through its per-action alias: `MoveBehavior`, `CloneBehavior`, `BoundsConstraint`, `RotateBehavior`, `InsertBehavior`, `LassoSelectBehavior` | A binding's `opts.behaviors`; a preset's `moveBehaviors` or `resizeBehaviors`; for resize, the `resizePolicy` dep's `constraints` (`useResizePolicyDepSource`); for move, also `FeaturePreset.moveBehaviors` | [§5.8](../05-input/08-behaviors.md#typed-per-action) |
| A tool | `ToolDef` (`id`, `bindings`; optional `actions`, `options`, `keybinding`, `hotkey`, `capabilities`, `hides`, `overlay`, `presentation`, and the rest) | `defineTool(def)`, then `<SceneCanvas tools>`, `FeaturePreset.tools`, or `PresetBuild.tools` | [§5.12](../05-input/12-tools.md) |
| A dep | A `DepSchema` entry, merged into `'@weasel-js/routing'`, and a `DepSource<K>`, `(below) => DepSchema[K]` | `useDepSource(name, source)`; `DepRegistry.register(name, source, { rank? })`; a contribution's `deps` | [§5.4](../05-input/04-deps-dependencies.md) |
| A snap source | `SnapSource` (`id`, `roles`, `collect(q)`; optional `tier`, `reachPx`, `gestures`, `angles`) | `<SceneCanvas snap>`'s `sources`, `FeaturePreset.snapSources`, or `useSnapSource(source)` under a canvas | [§5.18](../05-input/18-snapping.md#writing-a-source) |

A dep is two declarations: the entry, so `requires`, `useDepSource`, and `ContributionDeps` accept the name, and a
source for it.

```ts
declare module '@weasel-js/routing' {
  interface DepSchema { recording?: RecordingSession }
}
useDepSource('recording', () => session);
```

- **An action's params are typed by an `ActionParamSchema` entry**, merged into `'@weasel-js/routing'` like a dep,
  as a type literal ([§5.3](../05-input/03-actions.md#defining-one)). Its `params` form (a `PrefGroup`) makes a run
  eligible to be the last operation. Its default binding is `defaultBinding`, a `GestureSpec` or a list of
  `BoundGesture`s; `scope: 'hotkey'` moves it to the hotkey tier.
- **`register` validates the id.** An empty id, one starting with a reserved sigil, or one equal to `initial` or
  `engaged` throws. `useAction` re-registers when the action object's identity changes, so memoize it.
- **A behavior's order is the array's.** The first `onEnd` that does not return `undefined` decides the commit:
  ops replace it, `null` aborts it.
- **A tool owns its actions by declaring them.** A tool hook must not call `useAction` itself, since it may run
  above the `<ActionsProvider>`; list them in `ToolDef.actions`. Its options are a `ToolOptionsSpec` whose leaves
  are params of the actions it binds ([§5.12](../05-input/12-tools.md#tool-options)).
- **Override a dep, not the action.** A `useDepSource` under `<SceneCanvas>` wins over the canvas's and the
  presets' sources by rank, and its `below` reads the source it displaced
  ([§5.4](../05-input/04-deps-dependencies.md#overriding-a-dep)).
- **Snap sources are asked in a fixed order** (`snap.sources`, the presets' `snapSources`, `useSnapSource` in mount
  order, then the canvas defaults), and two sharing an id throw when a gesture begins. `useSnapSource` throws
  outside a `<SceneCanvas>` and re-registers on a new object, so pass a stable one
  ([§5.18](../05-input/18-snapping.md#configuring-a-canvas)).

## Changing the scene

| Unit | Implement | Register with | Page |
|---|---|---|---|
| A layout strategy | `LayoutStrategy<TPose>` (`childPoses`, `getDropTargets`, `snap`, `reflowPoses`, `commitDrop`; optional `fit`, `arrive`, `depart`, `acceptsDrop`, `releaseDrop`, and the rest) | A node's `layout`; `scene.setLayout(id, layout)`; for saving, a key in the scene `registry`'s `layout` table | [§3.9](../03-the-scene/09-layout.md) |
| An op kind | `RegisteredOp<P>` (`apply`, `revert`, optional `coalesceKey`) | `scene.registerOp(kind, handler, { replace? })`, or the scene's `ops` option | [§3.12](../03-the-scene/12-changing-a-scene.md#registered-ops) |
| An op factory | `(args) => Op`, for an external op rebuilt from its `name` and `args` | `registerOpFactory(name, build, options?)`, or a registry from `createOpRegistry({ parent? })` passed as the scene's `opRegistry` | [§3.13](../03-the-scene/13-history-on-a-scene.md#op-factories) |
| An edit pass | `SceneEditPass`, `(summary: SceneEditSummary) => readonly Op[] | null` | `scene.addEditPass(pass, { order? })`, which returns its remover | [§3.12](../03-the-scene/12-changing-a-scene.md#edit-passes) |

- **`kit:` and `revert:` are reserved.** `registerOp` throws on a kind with either prefix, and `recordOp` throws on
  a kind nothing registered. A saved history names the kind, so a scene that restores it registers the kind first.
- **Declare `coalesceKey` only when `revert` restores an absolute state.** Undoing a merged entry reverts with the
  first payload only.
- **A factory returns the op its call site would have made.** `restore()` asks a supplied `rebuildOp` first, then
  the scene's `opRegistry`, else `defaultOpRegistry`, which every host that names none shares.
- **An edit pass joins the edit's undo entry** and runs once per edit, by ascending `order`, over the summary as it
  stands at its turn. Undo, redo, and replay never run passes; a pass that throws reverts the edit.
- **A layout strategy sees world poses, upright,** and `commitDrop` writes pose ops only: reparenting belongs to
  the move action. `setLayout` throws on a key the registry does not hold.

## Paint and pixels

| Unit | Implement | Register with | Page |
|---|---|---|---|
| A paint kind | `PaintKindEntry`: the renderer's `PaintDrawKind` slots plus `label`, `seed`, `colorOf`, and optionally `stopsOf` with `fromStops`, `Editor`, `toSvg` | `registerPaintKind(entry, options?)` or `registerPaintKindLoader(id, load, options?)` from `@weasel-js/paint-kinds` | [§2.2](../02-foundations/02-paint-and-stroke.md#registering-and-reading) |
| A paint kind's draw half alone | `PaintDrawKind` | `registerPaintDrawKind(entry, options?)` from `@weasel-js/renderer`; `registerPaintKind` calls it | [§4.2](../04-drawing/02-the-renderer.md#paint-draw-kinds) |
| A marker | `MarkerEntry` (`id`, `path(ctx)`; optional `fill`, `outline`, `inset`, `orient`, `reads`, `toSvg`), keyed by the string a stroke's `markerEnd` holds | `registerMarker(entry)` from `@weasel-js/stroke` | [§2.2](../02-foundations/02-paint-and-stroke.md#the-marker-registry) |
| A shader program | `ProgramSource`, `{ glsl?, wgsl? }`, each a `ShaderSource` | `registerProgram(id, source, options?)`, which returns a `ShaderProgramHandle` | [§4.2](../04-drawing/02-the-renderer.md#shader-programs) |
| An effect | `EffectProgramSource`, `{ glsl?, wgsl? }`, a fragment stage only | `registerEffect(id, source, options?)`; the handle goes in an `Effect`'s `program` | [§4.2](../04-drawing/02-the-renderer.md#effects) |

- **A marker id becomes the `id` of an SVG `<marker>`,** so it is an XML name with no colons; prefix an app's own
  (`'app-my-head'`). `path` is drawn pointing +X with its anchor at the origin, in units of `ctx.size`.
- **A paint kind is a gradient** exactly when it carries both `stopsOf` and `fromStops`; one without the other
  throws.
- **A program's `registerProgram` returns no release;** `programSourceRegistry.register` does. Nothing compiles at
  registration: each renderer compiles on the first frame that draws with the program, or on
  `renderer.registerProgram(handle)`.
- **An effect goes through `registerEffect`, never `registerProgram`,** whose vertex stage samples the source
  upside down. Output from both is premultiplied.

## Data in and out

| Unit | Implement | Register with | Page |
|---|---|---|---|
| A content handler | `ContentHandlerEntry` (`id`, `match`, `handle`; optional `types`, `priority`) | `registerContentHandler(entry, { replace? })` for every canvas, or `<SceneCanvas ingestion>`'s `handlers` for one | [§5.20](../05-input/20-content-arriving.md#content-handlers) |
| An export format | `ExportFormat<TOptions>` (`id`, `label`, `mimeType`, `extension`, `multiRegion`, `export`; optional `options`) | `registerExportFormat(format, options?)` from `@weasel-js/export` | [§9.2](../09-data-in-and-out/02-export.md#the-format-registry) |

- **Handlers run by `priority`, highest first.** At equal priority a canvas's own run ahead of the registry's.
  A `match` predicate that throws counts as no match.
- **An export format's `export` gets whatever the caller passed,** so it treats each of its own options as
  optional. PNG registers itself on first use as a fallback, so a format registered under `png` replaces it.

## Settings and numbers

| Unit | Implement | Register with | Page |
|---|---|---|---|
| A pref kind | A leaf whose `kind` is outside the built-ins: a `PrefCustom` | `registerPrefKind(kind, def)` from `@weasel-js/prefs-schema`, for how its values are checked, compared, and laid out; optional. Each surface takes a `LeafRenderer` for it in `renderers`, keyed by kind | [§12.1](../12-settings/01-schemas.md#custom-kinds), [§12.4](../12-settings/04-one-schema-every-surface.md) |
| A quantity display kind | `DisplayKind` (`kind`, `format`; optional `speak`, `parse`, `mathml`, `nextChange`) | `registerDisplayKind(kind)` from `@weasel-js/quantity` | [§2.5](../02-foundations/05-numbers-with-units.md#kinds) |
| A unit | `UnitDefinition` (`name`, `symbol`; optional `compact`, `intl`, `spoken`, `css`) | `registerUnit(def)` from `@weasel-js/quantity` | [§2.5](../02-foundations/05-numbers-with-units.md#the-catalog) |

- **A custom pref kind is stored as given** unless its registration has a `check` or a validator for its kind is
  passed; `isBuiltinPref(leaf)` narrows a leaf to the built-ins so a renderer's switch can tell them apart.
- **An unknown display kind resolves to `decimal`** and keeps its tag, so a document saved with a custom kind
  opens without it. `registerDisplayKind` can replace a built-in, and its disposer restores what it shadowed.

## Glyphs

| Unit | Implement | Register with | Page |
|---|---|---|---|
| An icon table | `IconTable` (`namespace`, `owner`, `icons`, each an `IconGlyph`) | `IconRegistry.add(tables)` on a registry from `createIconRegistry`, or `<IconRegistryProvider icons>` from `@weasel-js/icons/react` | [§11.4](../11-app-chrome/04-icons.md#the-registry) |
| A cursor glyph | `CursorGlyph` (`box`, `hotspot`, `paths` by paint role; optional `radius`, `over`) | No registration. `bakeCursor(glyph, options)` makes a CSS cursor from any glyph; `cursorFor` and `cursorGlyph` take only the shipped names | [§5.17](../05-input/17-cursors.md#authored-cursors) |

- **A namespace has one owner,** which the registry reports. Keep a provider's `icons` stable, as a module
  constant: a new array releases the tables the last one registered and registers its own.
- **Cursor path data is absolute `M`, `L`, `A`, and `Z` only;** anything else throws when measured.

## Editing contexts

| Unit | Implement | Register with | Page |
|---|---|---|---|
| A mode | `ModeDefinition` (`id`, `kind`, `allows`, `scoping`; optional `label`, `entry`, `exit`, `commit`, `cancel`, `defaultTool`, `workspace`, and the rest) | `createModeRegistry({ modes, initial })`, then `<SceneCanvas modes>` | [§5.19](../05-input/19-modes-and-capabilities.md#a-mode-modedefinition) |
| A path-edit extension | `PathEditExtension` (`id`; optional `marks`, `parts`, `markAt`, `deleteMark`, `drag`, `finishEdit`, `finishTransform`, `representation`) | `FeaturePreset.pathEdit` | [§6.8](../06-editing/08-paths.md#the-extension-seam) |

- **A mode registry is built whole.** `createModeRegistry` throws on two modes sharing an id and deep-freezes each
  definition; to change what a mode allows, register a changed copy. The canvas does not enter modes: install the
  shortcut contributions or call the machine ([§5.19](../05-input/19-modes-and-capabilities.md#on-a-canvas)).
- **A tool or contribution joins a mode through its capability tags**, never by naming the mode.
- **Path-edit extensions are consulted in preset order,** and `id` is unique per canvas.

## App chrome

| Unit | Implement | Register with | Page |
|---|---|---|---|
| A HUD widget | `Widget` (`id`, `bounds`, `draw`, `hitTest`, `onPointer`, `dispose`; optional focus, key, and accessibility members) | No registration: `hud.add(widget)` on a `Hud`, installed on a canvas by `createHudContribution(hud)` or `attachHud(api, hud)` | [§11.6](../11-app-chrome/06-widgets-on-the-canvas.md#the-widget-contract) |
| A headless component | `HeadlessComponent<S, L, T, O>`: `measure(state, constraints, env)` shared, `draw(state, target)` per target | No registration: a target calls it | [§11.2](../11-app-chrome/02-headless-behavior.md#the-measure-and-draw-contract) |
| A lab capability | A field on the instrument (`canvas`, `stage`, `orbit`, `layers`, `annotations`, `dragDrop`, `undo`, `job`, `clock`, `tools`, `chrome`) | `defineInstrument(…)`: declaring the field is what makes the trial provide it | [§13.2](../13-app-frames/02-labs.md#capabilities) |
| A lab chrome contribution | `TrialContribution` for a trial's regions, `LabContribution` for the lab's | The instrument's `chrome`, `<Lab chrome>` for every trial, or `<Lab labChrome>` | [§13.2](../13-app-frames/02-labs.md#chrome) |

- **A HUD belongs to one canvas at a time.** `attachHud` throws on a HUD already attached; its contribution's
  id is `'weasel-hud'` with `claimed: true` eligibility.
- **`measure` reads only the state and the target's `MeasureEnv`,** so a DOM component and a HUD widget measuring
  one state answer the same box; `draw`'s output is the target's own.
- **Lab capabilities compose, with one camera per trial.** `canvas` wins over `stage`, and `orbit` beside either
  throws. Undo is on unless `undo: false`.
- **A chrome contribution's region** is one of `TrialRegion` (`titlebar`, `toolbar`, `palette`, `sidebar`,
  `viewport`, `status`) or `LabRegion` (`header`, `palette`, `sidebar`, `aside`, `footer`, `overlay`). A
  contribution under a transient built-in's id throws.

## Read from

The owning pages above, each read only where it covers its unit, and the source behind every registering call:
`packages/core/src/canvas/shapeTrait/NodeShape.ts` (`registerNodeShape`), `canvas/SceneCanvas/nodeTraits.ts`
(`createNodeKindPreset`, `NodeKindPresetSpec`), `canvas/SceneCanvas/features.ts` (`FeaturePreset`),
`canvas/SceneCanvas/props.ts`, `canvas/SceneCanvas/sceneProps.ts`, `canvas/deps/insertFactories.ts`,
`canvas/hitTargets/affordanceAt.ts` (`layerAffordance`), `affordances/composeAffordanceLayer.ts`,
`core/scene/nodeState/NodeRouting.ts`, `core/scene/nodeState/NodeProperties.ts`, `core/scene/nodeFields/sceneRegistry.ts`,
`core/scene/store/useSceneOptions.ts`, `core/ops/registry.ts` (`registerOpFactory`),
`domains/ingestion/contentHandlers.ts`, and `domains/snap/registry.ts` (`useSnapSource`);
`packages/routing/src/interactions/actions/defineAction.ts`, `ActionsProvider.tsx` (`useAction`), and
`depRegistry.tsx` (`useDepSource`); `packages/routing/src/tools/defineTool.ts`;
`packages/gestures/src/ui/spec.ts` and `matchTarget.ts` (`TargetSpec`, `hitPredicate`);
`packages/renderer/src/shaders/registerProgram.ts` and `effects/types.ts`; `packages/paint-kinds/src/paintKinds.ts`;
`packages/stroke/src/strokeMarkers.ts`; `packages/export/src/exportFormats.ts`; `packages/quantity/src/present.ts`
and `catalog.ts`; `packages/icons/src/registry.ts`; `packages/cursor/src/registry.ts`, `bake.ts`, and `mark.ts`;
`packages/modes/src/registry.ts`; `packages/hud/src/tool.ts`; `packages/labkit/src/lab/labProps.ts`,
`instrument/defineInstrument.ts`, `chrome/types.ts`, and `chrome/labTypes.ts`; and
`packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx` (2026-12-13).

Not yet covered here, and still to be read from the source: seams the ontology entry does not list, among them
textures (`registerTexture`), node upgrades (`SceneRegistry`'s `upgrades`), arrival handlers
(`scene.setArrivalHandler`), and keymaps (`createKeymapContribution`).
