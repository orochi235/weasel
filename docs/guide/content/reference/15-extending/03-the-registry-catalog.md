---
packages: [core, registry]
---

# 15.3 The registry catalog

A **registry** is a keyed store a host consults at run time to find what was added to it: a paint kind by id,
an action by id, a painter by the node it matches. This page lists every registry in weasel: what it holds,
how far its entries reach (its scope), how it answers a second registration under a taken key (its rule), the
call that adds to it, its package, and the page that owns its subject.

Most registries are built on `@weasel-js/registry`, which has no React, no DOM, and no dependency: either on
its reflectable store (`createReflectable`) or on its extension registry (`createExtensionRegistry`).
`@weasel-js/core` re-exports both factories and `ExtensionConflictError` from its root. React is a required
peer of core, so anything imported from core's root needs it, although the module-level `register…`
functions it carries (`registerNodeShape`, `registerContentHandler`, `registerOpFactory`) use no React
themselves. The per-provider and lab registries are mounted by React providers; a canvas's per-component
registries live in `<SceneCanvas>` and its hooks, though `createNodeRouting`, `createNodeProperties`,
`createModeRegistry`, and `createClockRegistry` use no React.

The four rules a registry follows are defined under [By rule](#by-rule): a reflectable store stacks a second
registration over the first; an extension registry refuses it unless asked to replace; a priority-ordered
predicate list asks its entries in turn; a read-only table is fixed when its host is made.

Registries as a mechanism (stacking, rank, release, `parent`) are [§2.3](../02-foundations/03-registries.md).
The extension units that go into these registries, grouped by what they add, are
[§15.1](01-extension-units.md); shipping several as one feature is
[§15.2](02-shipping-a-feature.md).

## By scope

### Module-wide

One registry per loaded copy of the package, consulted by every canvas, scene, and renderer on the page. Each
`register…` call returns its disposer unless the table says otherwise.

| Registry | Holds, keyed by | Rule | Add with | Package | Subject |
|---|---|---|---|---|---|
| `fontRegistry` | A family's baked atlas faces, by family; each face keyed `weight|style` | Reflectable, `set` | `registerFont(family, variant, metricsUrl, atlasUrl, opts?)`, which returns a `Promise<void>`; other URLs for a held variant reject unless `replace` | font | [§7.3](../07-text/03-fonts.md) |
| `fontOutlineRegistry` | Font file bytes for one face, keyed `family|weight|style` | Reflectable, `set` | `registerFontOutlines(family, variant, source, opts?)`; a later registration of the face replaces it | font | [§7.3](../07-text/03-fonts.md) |
| Shaper and bidi engine | One engine each, found by every layout | Extension (same engine holds again; a different one throws unless `replace`) | `registerShaper(shaper, opts?)`, `registerBidi(engine, opts?)`; `null` takes it out | text | [§7.4](../07-text/04-shaping-and-direction.md) |
| `paintKindRegistry` | Paint kinds, by id; the built-ins pushed as fallbacks | Reflectable, `push` | `registerPaintKind(entry, { fallback? })`, `registerPaintKindLoader(id, load, { fallback? })` | paint-kinds | [§2.2](../02-foundations/02-paint-and-stroke.md) |
| `paintDrawKindRegistry` | A paint kind's draw half, by id, with the shader programs it declares | Reflectable, `push` | `registerPaintDrawKind(entry, { fallback? })`; `registerPaintKind` registers it too | renderer | [§2.2](../02-foundations/02-paint-and-stroke.md) |
| `markerRegistry` | Stroke markers, by id; the built-ins pushed as fallbacks | Reflectable, `push` | `registerMarker(entry)` | stroke | [§2.2](../02-foundations/02-paint-and-stroke.md) |
| `textureRegistry` | Images for shader texture uniforms, by handle id | Reflectable, `set` | `registerTexture(image)` returns a `TextureHandle` with a fresh `tex_<n>` id; `unregisterTexture(handle)` drops it | renderer | [§4.9](../04-drawing/09-images-shaders-and-effects-on-nodes.md) |
| `programSourceRegistry` | Custom shader program sources (GLSL, WGSL, or both), by id | Extension, two sources the same when `sameProgramSource` says so | `registerProgram(id, source, options?)` and `registerEffect(id, source, options?)` return a `ShaderProgramHandle`, not a disposer; `programSourceRegistry.register` returns the release | renderer | [§4.9](../04-drawing/09-images-shaders-and-effects-on-nodes.md) |
| `defaultNodeShapes` | Shape painters: which draws a node | Predicate list, extension conflicts | `registerNodeShape(painter, { priority?, replace? })` | core | [§4.6](../04-drawing/06-painters.md) |
| `contentHandlerRegistry` | Handlers for content arriving by paste, drop, or file picker, by id | Predicate list, extension conflicts | `registerContentHandler(entry, { replace? })` | core | [§5.20](../05-input/20-content-arriving.md) |
| `defaultOpRegistry` | Op factories, by op name, over the kit's own | Extension | `registerOpFactory(name, build, options?)` | core | [§3.13](../03-the-scene/13-history-on-a-scene.md) |
| `mountedCanvasRegistry` | Every mounted kit canvas, by the element it measures | Reflectable, `set`: a canvas mounting on an element another holds replaces it | `registerMountedCanvas(entry)`; found with `findMountedCanvas` | core | [§4.3](../04-drawing/03-canvases.md) |
| `exportFormatRegistry` | Export formats, by id; `png` first | Reflectable, `push` | `registerExportFormat(format, { fallback? })` | export | [§9.2](../09-data-in-and-out/02-export.md) |
| `capabilityNounRegistry` | The nouns capability tags name, by name; the kit's own first | Reflectable, `push` | `registerCapabilityNoun(noun, { fallback? })` | modes | [§5.19](../05-input/19-modes-and-capabilities.md#nouns) |
| `outlineRegistry` | Named diagram outlines; the built-ins pushed as fallbacks with source `'kit'` | Reflectable, `push` | `registerOutline(name, def)` | diagram | [§10.3](../10-other-spaces/03-diagrams.md) |
| `unitRegistry` | Catalog units, under every name, symbol, and alias each gives | Reflectable, `push` | `registerUnit(def)` | quantity | [§2.5](../02-foundations/05-numbers-with-units.md) |
| `displayKindRegistry` | Display kinds, by `kind` tag; the built-ins pushed as fallbacks | Reflectable, `push` | `registerDisplayKind(kind)` | quantity | [§2.5](../02-foundations/05-numbers-with-units.md) |

Rules that bite here:

- **Effects are programs.** `registerEffect` registers through `registerProgram`, so an effect and a program
  share one id space.
- **A program registration lasts for the module's lifetime** when made through `registerProgram`. Registering
  a different source with `replace` makes every renderer that compiled the old one recompile on its next
  frame.
- **`exportFormatRegistry` and `capabilityNounRegistry` register their built-ins on first read**: every member,
  `subscribe` included, seeds them first.
- **Paint kinds come in two halves.** `registerPaintKind` puts the draw half on first and takes it off first;
  `paintKindRegistry` and `paintDrawKindRegistry` each hold their own half.

### Per scene

Each scene holds these itself; a second scene sees none of them.

| Registry | Holds, keyed by | Rule | Add with | Package | Subject |
|---|---|---|---|---|---|
| `scene.registeredOps` | Op kinds the scene can apply and revert, the kit's `kit:` kinds included | Reflectable, `set`, with extension conflicts | `scene.registerOp(kind, handler, { replace? })` | core | [§3.12](../03-the-scene/12-changing-a-scene.md) |
| `scene.registry` | Function fields by key (`clipFromPose`, `copiesFromPose`, `derivePath`, `derivePose`, `layout`) and load-time `upgrades` | Read-only table, `SceneRegistry` | The `registry` option of `useScene`, `createScene`, or `loadScene` | core | [§3.19](../03-the-scene/19-saving-and-loading.md), [§3.7](../03-the-scene/07-derived-nodes.md) |
| `nodeShapesOf(scene)` | The scene's own painters, resolved ahead of `defaultNodeShapes` | Predicate list, extension conflicts | `nodeShapesOf(scene).register(painter, options?)`; `<SceneCanvas>` installs its presets' `shapes` here | core | [§4.6](../04-drawing/06-painters.md) |
| An op registry | Op factories a restore or replay resolves through | Extension, with `parent` | The `opRegistry` option of `useScene` or `createHistory`, made by `createOpRegistry({ parent? })` | core | [§3.13](../03-the-scene/13-history-on-a-scene.md) |

- **Reserved op kinds.** `registerOp` throws for a `kit:` or `revert:` kind. The same handler again is no
  change; a different one for a taught kind throws unless `replace` is set, and history already recorded
  under the kind then replays through the new handler.
- **A function field travels as its key.** A live function cannot ride a serializable op payload or a JSON
  snapshot, so each field is saved as a key into `scene.registry`'s table of that field. The `registry`
  option is required only when saving or loading a scene that uses function fields.
- **Op registries are per host, not per scene by default.** A scene or history that names no `opRegistry`
  resolves through `defaultOpRegistry`, shared by every such host on the page. `createOpRegistry()` falls back
  to the kit's factories; `createOpRegistry({ parent: null })` resolves only its own.
- **Painters lookups pass the scene.** Drawing, picking, bounds, chrome, and export all ask
  `nodeShapesOf(scene)`. A headless render or an export with no scene of its own resolves through
  `defaultNodeShapes`.

### Per provider { .react }

A provider component holds one registry for the tree beneath it. Actions and deps nest: each node's
registrations sit over its parent's, and a read starts at the leaf.

| Registry | Holds, keyed by | Rule | Add with | Package | Subject |
|---|---|---|---|---|---|
| Actions (`ActionsNode`) | Actions, by id, over the node's parent | Reflectable, `push`, `layered` and `holdPlace` | `useAction(action)`, or `register(action)` on the `ActionsRegistry` | routing | [§5.3](../05-input/03-actions.md) |
| Dep sources (`DepNode`) | Dep sources, by dep name, over the node's parent | Reflectable, `push`, `layered`, with `rank` | `useDepSource(name, source)`, or `register(name, source, { rank? })` on the `DepRegistry` | routing | [§5.4](../05-input/04-deps-dependencies.md) |
| Icons (`IconRegistry`) | Glyphs, by `namespace:name` ref, with an owner per namespace | Reflectable, `push`, `holdPlace`: tables as fallbacks, overrides at rank 1 | `add(tables)` and `override(ref, glyph, source?)` on the registry; the `icons` prop of `IconRegistryProvider`, `IconRegistryScope`, or `WeaselProvider` | icons | [§11.4](../11-app-chrome/04-icons.md) |
| Tools slot (`ToolsScope`) | The `ToolsApi` of the canvas that published last | Newest mounted publisher wins | `usePublishTools(tools)`; read with `useScopedTools()` | routing | [§5.12](../05-input/12-tools.md) |

- **Actions and deps stack by design.** Both stores are `layered`, so a registration over a live one is never
  a clash. A displaced registrant comes back when the one above it leaves. A dep source receives `below`, which
  reads the source it displaced, in its own scope or one above. Dep sources at one name stack by `rank`
  (default 0) before age.
- **`holdPlace` keeps an action's slot** through a release followed at once by a register, which is what
  `useAction` does when its action object changes.
- **A namespace has one owner.** A table claiming a namespace another owner holds throws
  `IconNamespaceClaimedError`, and a refused batch registers nothing.

### Per component

A component or hook builds these for itself and drops them when it unmounts.

| Registry | Holds, keyed by | Rule | Add with | Package | Subject |
|---|---|---|---|---|---|
| A canvas's tools | Tools by id, and ambient entries | Read-only table: a registry key must equal its tool's `id`, or `useTools` throws | `useTools({ registry, ambient?, active?, modes? })` | routing | [§5.12](../05-input/12-tools.md) |
| A canvas's registered layers | `RenderLayer`s attached from outside the `layers` prop | Counted set: registering a layer again moves it to the top, and it stays until every registration is released | `registerLayer(layer)` on `CanvasExtensionApi`; a `SurfaceContribution`'s layers register this way | core | [§4.5](../04-drawing/05-render-layers-and-slots.md) |
| A canvas's slot layers | Slot names to layers; custom entries anchored `before` or `after` a slot | Read-only table | The `layers` prop | core | [§4.5](../04-drawing/05-render-layers-and-slots.md) |
| A canvas's routing traits | `NodeRoutingEntry`s, by `name` | Predicate list on a reflectable `set`; a duplicate name throws | The `<SceneCanvas>` `routing` prop or a preset's `routing`; `createNodeRouting().register(entry)` | core | [§5.16](../05-input/16-picking.md) |
| Node properties | `NodePropertiesEntry`s, by `name` | Reflectable, `set`; a duplicate name throws | A preset's `properties`; `createNodeProperties().register(entry)` | core | [§11.7](../11-app-chrome/07-components-bound-to-a-scene.md) |
| A canvas's content handlers | Handlers for this canvas only, run with the page's | Predicate list | `<SceneCanvas>` `ingestion.handlers` | core | [§5.20](../05-input/20-content-arriving.md) |
| Preset claims | Names the enabled presets give a role (`shapes`, `routing`, and the rest) | Extension, one throwaway registry per merge | `<SceneCanvas>` `features` | core | [§5.14](../05-input/14-presets.md) |
| Modes | Mode definitions, by id, each deeply frozen | Read-only table: fixed at creation; two modes sharing an id throw | `createModeRegistry({ modes, initial })` | modes | [§5.19](../05-input/19-modes-and-capabilities.md) |
| Clocks | Each run's clock, by id, and one shared among them | Reflectable, `push` | `register(id, handle, target?)` on a `ClockRegistry` from `createClockRegistry(shared?)` | clock | [§8.1](../08-motion/01-clocks.md) |

- **Routing classifies by first match.** `classify(data, node?)` walks the entries in registration order and
  answers the first whose `matches(data, node)` is true, or `'unknown'`. An unset `routing` prop falls back to
  `inferredNodeRouting`; an empty list opts out, and every hit is `kind: 'unknown'`.
- **Preset claims.** Two presets giving one name values the claim does not call the same throw, naming both
  presets. A name the consumer's own prop gives keeps the consumer's value.
- **Content handlers at equal priority.** `handlersFor(own)` merges the canvas's handlers with the page's,
  priority-ordered, and at equal priority the canvas's run first.

### Per renderer

| Registry | Holds | Rule | Add with | Package | Subject |
|---|---|---|---|---|---|
| Compiled programs (`CustomPrograms`) | One renderer's compiled copies of the module-level program sources, by id | A cache over `programSourceRegistry`: a source is compiled the first time the renderer draws with it | `WeaselRenderer.registerProgram(handle)` compiles ahead of the first draw and throws `ShaderCompileError` | renderer | [§4.2](../04-drawing/02-the-renderer.md) |

- **Nothing compiles at registration.** A renderer that meets a failing source reports it once to the console
  and draws nothing for that command; a renderer whose backend's language the source lacks draws nothing
  for it either, and says so once.
- **Recompiling advances an epoch.** Compiling a program again over one already drawn with, or dropping it,
  leaves every retained surface drawn by the old one stale.
- Textures follow the same split: `textureRegistry` is module-wide, and every renderer that uploaded a texture
  frees its copy at the top of its next frame after `unregisterTexture`.

### In a lab { .react }

labkit's runtime holds registries of its own, one per lab page or lab, made in its providers.

| Registry | Holds | Rule | Made by | Subject |
|---|---|---|---|---|
| Cameras | Cameras, by key, for chrome that acts on a camera it does not contain; one published `idle` goes under every one that is not | Reflectable, `push`, `layered` | `createCameraRegistry()` | [§13.2](../13-app-frames/02-labs.md) |
| Panel hosts | Where an undocked panel's DOM lives, by key | Reflectable, `set` | `createPanelHostRegistry()` | [§13.2](../13-app-frames/02-labs.md) |
| Mark stores | Each open trial's annotation store, by trial id | Reflectable, `push`, `layered` | `createLabMarkStores()`; a trial joins with `useRegisterTrialMarks` | [§13.2](../13-app-frames/02-labs.md) |

## By rule

| Rule | A second registration under a held key | Reads | Built on | Registries |
|---|---|---|---|---|
| **Reflectable store, `push`** | Stacks over the first and goes live; its disposer uncovers what it displaced. A clash at one rank warns once in development, unless the store is `layered` or the first was a `fallback`. | `get(key)`, `entries()` in first-registration order | `createReflectable` | Paint kinds, draw kinds, markers, export formats, capability nouns, outlines, units, display kinds, icons, actions, dep sources, clocks, cameras, mark stores |
| **Reflectable store, `set`** | Replaces in place, as `Map.set` does: a newer version, not an override, and no conflict recorded | As above | `createReflectable` | Fonts, font outlines, textures, mounted canvases, scene op kinds, routing traits, node properties, modes, panel hosts |
| **Extension registry** | The same value again is no change, held until every release runs. A different value throws `ExtensionConflictError`, in development and production alike, unless `replace` is passed. | `get(id)`; a registry with a `parent` resolves its own ids first | `createExtensionRegistry` | Op factories, shader programs and effects, preset claims |
| **Priority-ordered predicate list** | Each entry is asked in order, and the first that matches answers | A walk in evaluation order | Its own lists | Node shapes, content handlers, routing traits |
| **Read-only table** | Not possible: the table is given whole when its host is made, and a new table replaces it | Property lookup | Plain records | `SceneRegistry`, a canvas's tools, the `layers` prop, modes |

Several registries keep the extension registry's conflict rule without being built on it: node shapes,
content handlers, scene op kinds, and the shaper and bidi engine slots each throw (or reject) on a different
value under a taken id unless `replace` is passed. Routing traits, node properties, and modes throw a plain
`Error` on a duplicate name instead, with no `replace`.

### The predicate lists in order

| List | Evaluation order | Match |
|---|---|---|
| Node shapes | `'high'` painters, nearest registry first; then the kit's built-ins; then `'normal'` painters, nearest first; then the path-pose and rect fallbacks | `NodeShapeEntry.matches` |
| Content handlers | Highest `priority` first (default 0; the kit's own at -100), registration order within a tie | `match`: a MIME glob, a list of them, or an item predicate. The first matching handler takes every item it matches, and leftovers continue down the list. |
| Routing traits | Registration order | `matches(data, node)`; with no match, `'unknown'` |

A predicate `match` on a content handler names the globs it could accept in `types`, since a drag still in
flight shows its MIME types and no contents. Without `types`, no drag can be refused while that handler is
registered.

### Reading one

Every registry built on either factory hands out a `Reflection` ([§2.3](../02-foundations/03-registries.md#reflection)),
so a debug overlay or a conflict check walks any of them the same way. Its `name` is the store's `name`, or an
extension registry's `kind`.

| Reflection | `name` | Where |
|---|---|---|
| `fontRegistry` | `'fonts'` | font |
| `fontOutlineRegistry` | `'font outlines'` | font |
| `paintKindRegistry` | `'paint kinds'` | paint-kinds |
| `paintDrawKindRegistry` | `'draw kinds'` | renderer |
| `markerRegistry` | `'stroke markers'` | stroke |
| `textureRegistry` | `'textures'` | renderer |
| `programSourceRegistry` | `'shader program'` | renderer |
| `defaultOpRegistry`, and every `createOpRegistry()` | `'op factory'` | core |
| `contentHandlerRegistry` | `'content handlers'` | core |
| `mountedCanvasRegistry` | `'mounted canvases'` | core |
| `exportFormatRegistry` | `'export formats'` | export |
| `capabilityNounRegistry` | `'capability nouns'` | modes |
| `outlineRegistry` | `'outlines'` | diagram |
| `unitRegistry` | `'units'` | quantity |
| `displayKindRegistry` | `'display kinds'` | quantity |
| `scene.registeredOps` | `'op handlers'` | core |
| A `NodeRouting`'s and a `NodeProperties`'s `reflection` | `'node routing'`, `'node properties'` | core |
| An `ActionsRegistry`'s and a `DepRegistry`'s `reflection` | `'actions'`, `'dep sources'` | routing |
| An `IconRegistry`'s `reflection` | `'icons'` | icons |
| A `ModeRegistry`'s and a `ClockRegistry`'s `reflection` | `'modes'`, `'clocks'` | modes, clock |

An `ActionsRegistry`'s and a `DepRegistry`'s `reflection` hold only the registrations at that node, none from
the scopes above or below it, and a hand-built registry may leave it out. Node shapes have no reflection:
`NodeShapes.entries()` lists every painter a registry resolves, its parent's included, in evaluation order.

## Isolation

Hosts that must not see each other's extensions each hold their own registry; hosts that should share hold one,
or children of one.

| What is kept apart | How |
|---|---|
| Two `<SceneCanvas>`es' input | Each mounts an input scope of its own under the root its `WeaselProvider` gives, so two canvases need no isolation for this. |
| Two kit roots' actions, deps, active tool, selection, pointer, and tools slot | `WeaselProvider isolate` mounts every one of those providers unconditionally rather than joining one in scope. Isolated providers share nothing, and a toolbar outside both drives neither. labkit's `TrialScope` does this for each trial. |
| Icons | `isolate` leaves the icon registry alone: icons are the app's. A `WeaselProvider` or `IconRegistryScope` given `icons` or `iconVariants` mounts a registry of its own; otherwise it joins the one in scope. |
| Painters | A painter in `nodeShapesOf(scene)` paints nothing in another scene. Only `registerNodeShape` reaches every scene. |
| Op factories | A host passes its own `createOpRegistry()` as `opRegistry`. A child registry never leaks into its parent, so a parent's own registration is never refused for an id a child holds. |
| Content handlers | A handler for one canvas goes in its `ingestion.handlers`, not `registerContentHandler`. |
| Routing traits, preset claims, layers, tools | Per component already: each canvas builds its own. |

## Read from

`packages/registry/src/extensions/reflectable.ts` and `extensionRegistry.ts`; `packages/core/src/WeaselProvider.tsx`,
`canvas/shapeTrait/nodeShapeRegistry.ts`, `canvas/shapeTrait/NodeShape.ts`, `canvas/backend/mountedCanvases.ts`, `canvas/layers/useExtraLayers.ts`,
`canvas/layers/layerSlots.ts`, `canvas/extension/canvasExtension.ts`, `canvas/extension/surfaceContribution.ts`,
`canvas/SceneCanvas/presetTraits.ts`, `canvas/SceneCanvas/useNodeKinds.ts`,
`canvas/SceneCanvas/ActionsProviderIfRoot.tsx`, `canvas/SceneCanvas/DepRegistryProviderIfRoot.tsx`,
`core/ops/registry.ts`, `core/ops/createHistory.ts`, `core/scene/ops/opTable.ts`, `core/scene/types.ts`,
`core/scene/nodeFields/sceneRegistry.ts`, `core/scene/nodeFields/nodeFnFields.ts`, `core/scene/store/useSceneOptions.ts`,
`core/scene/nodeState/NodeRouting.ts`, `core/scene/nodeState/NodeProperties.ts`, and `domains/ingestion/contentHandlers.ts`;
`packages/routing/src/interactions/actions/ActionsProvider.tsx`, `depNode.ts`, `registry.ts`, and
`tools/toolsScope.tsx` and `tools/useTools.ts`; `packages/icons/src/registry.ts` and
`react/IconRegistryProvider.tsx`; `packages/renderer/src/shaders/registerProgram.ts`,
`shaders/CustomPrograms.ts`, `effects/types.ts`, `paintKinds.ts`, and `textures/registerTexture.ts`;
`packages/paint-kinds/src/paintKinds.ts`; `packages/stroke/src/strokeMarkers.ts`;
`packages/font/src/atlasState.ts`, `registerFont.ts`, and `outline/registering/outlineRegistry.ts`;
`packages/text/src/layout/shaping/shaperRegistry.ts` and `bidiRegistry.ts`; `packages/export/src/exportFormats.ts`;
`packages/diagram/diagram/src/outlines/table.ts`; `packages/quantity/src/catalog.ts` and `present.ts`;
`packages/modes/src/registry.ts`; `packages/clock/src/registry.ts`; `packages/labkit/src/canvas/cameraRegistry.ts`,
`lab/panelHost.ts`, `annotations/records/labMarkStores.ts`, and `trial/TrialScope.tsx` (2026-12-13).

Not yet covered here, and still to be read from the source: the per-object side tables keyed by a scene, a
canvas, or a renderer (`registerLayoutWriter`, `registerSharedJSON`, `registerPaintStandIn`,
`registerRendererParts`, `registerHostTextEditor`, `registerRemoval`, `registeredPathEffects`), svg's
`PaintServerRegistry`, the font package's `registerCanvasFont` and `registerAvailableFonts`, and the HUD's
`registerLoupe`.
