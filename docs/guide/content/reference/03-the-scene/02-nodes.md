---
packages: [core]
---

# 3.2 Nodes

A **node** is one entry in a scene's tree. Everything a canvas shows from a scene is a node, and the scene has
no other element. A node has an id, a kind, a layer, a pose, the app's `data`, a parent, a few flags, and
whatever it declares for the nodes that depend on it or sit under it.

Everything here is `@weasel-js/core`'s but the type `NodeId`, which is `@weasel-js/routing`'s, and nothing on
this page needs React.

| Names | `@weasel-js/core` | `@weasel-js/core/engine` |
|---|---|---|
| The types `SceneNode`, `SceneNodeBase`, `MarkNode`, `GroupNode`, `AnyNode`, `AddNodeSpec`, `StatedNodeFields`, `NodeClip`, `NodeLod`, `RungId` | Yes | Yes |
| `asNodeId`, `hasChildren`, `isLeaf`, `statedFields` | Yes | Yes |
| `nodeGates`, `isNodeHidden`, `isNodeLocked`, `hidesSubtree`, `hiddenLayerIds`, and the types `NodeGates`, `GateSource`, `GatedNode`, `GatedLayer` | Yes | Yes |
| `drawnParts`, `partsAtRung`, `DRAWS_NOTHING`, `DRAWS_SELF`, `DRAWS_CHILDREN`, `DRAWS_STAND_IN`, and the types `DrawnParts`, `PartsNode` | Yes | Yes |
| `defaultDrawOne` and the type `GroupBoxData` | Yes | No: they belong to the 2D drawing stack |

The scene that holds nodes, and the reads that find them (`get`, `nodes`, `roots`, `childrenOf`), are
[§3.1](01-a-scene.md). Placing a node under a parent, moving it, and removing it are
[§3.3](03-the-tree.md). Layers are [§3.4](04-scene-layers.md), and poses are
[§3.5](05-poses-and-frames.md). Every edit, and what a lock refuses, is
[§3.12](12-changing-a-scene.md). Painters are [§4.6](../04-drawing/06-painters.md), and
hit-testing is [§5.16](../05-input/16-picking.md). The guide teaches nodes in
[Chapter 2](../../02-a-scene-and-a-canvas.md).

## A node

```ts
interface NodeBase<TData, TLayer extends string, TPose> {
  readonly id: NodeId;
  readonly layer: TLayer;
  readonly pose: TPose;
  readonly data: TData;
  readonly parent: NodeId | null;
  readonly children?: readonly NodeId[];
  readonly pickable?: boolean;
  readonly hidden?: boolean;
  readonly locked?: boolean;
  // …and the declarations listed at the end of this page
}

interface MarkNode<TData, TLayer extends string, TPose = RectPose> extends NodeBase<TData, TLayer, TPose> {
  readonly kind: 'mark';
}
interface GroupNode<TData, TLayer extends string, TPose = RectPose> extends NodeBase<TData, TLayer, TPose> {
  readonly kind: 'group';
}
type Node<TData, TLayer extends string, TPose = RectPose> =
  | MarkNode<TData, TLayer, TPose>
  | GroupNode<TData, TLayer, TPose>;
```

The package exports `Node` as `SceneNode`, so it does not collide with the DOM's `Node`, and `NodeBase` as
`SceneNodeBase`. `AnyNode` is `SceneNode<unknown, string, unknown>`.

| Field | What it holds | Changed by |
|---|---|---|
| `id` | The node's id. See [Ids](#ids). | Nothing. |
| `kind` | `'mark'` or `'group'`. See [Kinds](#kinds). | Nothing. |
| `layer` | The scene layer the node is tagged to. A child may not be tagged below its parent's layer. | `setLayer` |
| `pose` | Where the node is, relative to its parent, or to the world for a root. | `setPose` |
| `data` | The app's payload. See [Data](#data). | `update` |
| `parent` | The id of its parent, or `null` for a root. | `move` |
| `children` | Its children's ids, in child order. Absent until the node gets its first child. | `add`, `move`, `reorder`, `remove` |
| `pickable`, `hidden`, `locked` | See [Flags](#flags). | `setHidden`, `setLocked` |

- **A node object is a live, readonly view.** It shows every later edit and stops being the node once the
  node leaves the scene. Hold the id across edits and look the node up again.
- **Read children through a helper.** An absent `children` and an empty one mean the same thing.
  `isLeaf(node)` is true for either, `hasChildren(node)` is true for a node with at least one child and
  narrows `children` to present, and `scene.childrenOf(id)` answers an empty list for both.

### What `add` takes

`scene.add(spec)` makes a node as one undo step and returns its id.

```ts
interface AddNodeSpec<TData, TLayer extends string, TPose = RectPose> extends StatedNodeFields {
  kind: 'mark' | 'group';
  layer: TLayer;
  pose: TPose;
  data: TData;
  id?: NodeId;
  parent?: NodeId | null;
  index?: number;
  dependsOn?: readonly NodeId[] | 'children';
  derivePath?: DerivePathFn<TPose, TData, TLayer>;
  derivePose?: DerivePoseFn<TPose, TData, TLayer>;
  clipFromPose?: ClipFromPoseFn<TPose>;
  copiesFromPose?: CopiesFromPoseFn<TPose, TData, TLayer>;
  layout?: LayoutStrategy<TPose>;
}
```

`StatedNodeFields` is the plain optional fields, each typed as on the node: `pickable`, `hidden`, `locked`,
`units`, `clip`, `consumesChildren`, `page`, `pageRun`, and `lod`.

- `kind`, `layer`, `pose`, and `data` are required. Every other field mirrors the node's field of the same
  name, apart from `parent` and `index`, which say where the node goes in the tree
  ([§3.3](03-the-tree.md)).
- `add` throws when the id is already in the scene or the parent is not (`SceneMembershipError`), when the
  layer is unknown or locked, when the parent is locked, and when the layer is below the parent's. A page or
  the page run is not refused by a locked layer.
- `statedFields(node)` answers the `StatedNodeFields` a node or a spec states, for spreading into another
  `add`. Its optional second argument is applied to each object-valued field, so a copy can detach them.

## Kinds

A node's kind says how it is drawn and picked, not whether it has children. A mark may hold children, which
are what it is made of, and an emptied group is still a group.

| | `'mark'` | `'group'` |
|---|---|---|
| What it is | A node drawn and picked as one thing: a shape, a label, an image. | A node the user gathers things into. |
| What the default painter draws | Whatever the first matching painter draws from its `data`. See [Data](#data). | Its box only, under its children, and only when its `data` holds a `background` or a `border`. No painter claims a group. |
| `data.fill` and `data.stroke` | Its own paint. | The paint its children's `'inherit'` takes. |
| A point query | Hits where the painter's ink covers the point. | Hits anywhere in its box. |
| A region query | Returns it. | Left out unless the query sets `includeGroups`: a region that took a group and its members would select the same ink twice. |
| `clip: 'outline'` | Clips children to the painter's silhouette. | Clips children to the silhouette of its `data.path`, else to its box. |

- **Ink.** A mark whose fill resolves to none is hit along its outline, within the stroke's reach, and not
  through its empty middle. One with no stroke either paints nothing, and a press goes through it. The two fallback painters report a fill whatever the data says, so their whole
  box or outline stays grabbable. A painter that declares no silhouette is hit anywhere in its box.
- **A press on a node inside a group selects the outermost group above it**, unless a group is entered
  ([§3.3](03-the-tree.md)). A group, and a node that declares `consumesChildren`, can be
  entered.
- **A group's box needs a rect pose.** `GroupBoxData` is `{ background?: Fill | null; border?: Stroke | null }`.
  The box is filled with `background` and stroked with `border`. A group whose pose has no numeric `x`, `y`,
  `width`, and `height` paints nothing of its own.

## Ids

| Name | What it is |
|---|---|
| `NodeId` | `string & { readonly __brand: 'NodeId' }`. Declared in `@weasel-js/routing`. |
| `asNodeId(s)` | Brands a string as a `NodeId`. It is a cast and checks nothing. |
| `spec.id` | The id `add` gives the node. Absent, the scene mints one. |
| `scene.mintId()` | The id `add` would give a spec with none, for code that has to name a node before it exists. |
| `generateId` | The scene option that replaces the kit's generator. The generator rules are in [§3.1](01-a-scene.md#ids). |
| `scene.incarnation(id)` | `number | undefined`: a token for the node `id` names right now. |

- **Ids are unique in a scene.** An `add` whose id the scene already holds throws.
- **An id can name different nodes over time.** `remove` followed by `add` with the same id, an undo or a
  redo that brings a removed node back, and `loadState` each put a new node object under the id.
- **`incarnation` tells those apart.** The token holds for as long as the node stays in the scene, whatever
  edits it takes: a pose write, a data update, a layer change, a move, a reorder, or the undo of any of them.
  It is different every time the id enters the scene, and `undefined` when the id is not in the scene.
  Compare tokens for equality only. Their order means nothing.

## Data

`data` is `TData`, the app's own type. The scene stores it and never interprets it.

- **`update(id, { data })` replaces it whole**, as one undo step. Data equal to what the node holds records
  nothing, and a locked node throws.
- **The scene keeps the value by reference.** It is the scene's from then on, and a development build freezes
  its plain objects and arrays ([§3.1](01-a-scene.md)).
- **Painters read it.** The default painter, `defaultDrawOne`, picks a mark's painter by what its `data` and
  pose hold. A scene with its own painters, or a canvas with its own `drawOne`, reads what it chooses
  ([§4.6](../04-drawing/06-painters.md)).

The table lists the built-in painters in the order they are tried, and the first whose test passes paints the
mark. A registered painter of `'high'` priority is tried before all of them, and one of `'normal'` priority
after `kit:image` and before the two fallbacks.

| Painter | Claims a mark when | Reads from `data` | Draws |
|---|---|---|---|
| `kit:derived` | It has a non-empty `dependsOn` and a `derivePath`. | `fill`, `stroke`, `vertexColors` | The derived path ([§3.7](07-derived-nodes.md)). |
| `kit:path` | Its pose is a rect pose and `data.path` is set. | `path`, `fill`, `stroke`, `vertexColors` | The path, its bounds fitted to the pose box. |
| `kit:shape` | Its pose is a rect pose and `data.shape` is `'rect'`, `'ellipse'`, `'polygon'`, or `'star'`. | `shape`, `sides`, `points`, `fill`, `stroke` | The shape in the pose box. A polygon or a star is built on the largest circle inside the box. |
| `kit:image` | Its pose is a rect pose and `data.image.src` is a non-empty string. | `image` | The bitmap in the pose box, or an outline until it has decoded. |
| `kit:path-pose` | Its pose is itself a path and not a rect pose. | `fill`, `stroke`, `vertexColors` | The pose. |
| `kit:rect-fallback` | Its pose is a rect pose. | `fill`, `stroke`, and `vertexColors` for rect paths | The pose box as a rectangle. |

| Field of `data` | Type | Meaning |
|---|---|---|
| `fill` | `Fill | 'inherit' | null` | The fill. Absent, `null`, and a fill with no `paint` are all none ([§2.2](../02-foundations/02-paint-and-stroke.md)). |
| `stroke` | `Stroke | 'inherit' | null` | The stroke. Absent and `null` are none. A stroke with no `paint` draws only the marker heads it carries. |
| `shape` | `string` | The built-in outline to draw. |
| `sides` | `number` | A polygon's sides. Default 6, rounded and held to 3 through 32. |
| `points` | `number` | A star's points. Default 5, rounded and held to 3 through 32. |
| `path` | `Path` | The outline to draw ([§2.1](../02-foundations/01-geometry.md)). |
| `image` | `{ src, previous?, opacity?, source?, flipX?, flipY? }` | `src` is a URL, a `blob:` URL, or a data URI. `previous` is a `src` drawn while this one decodes. `source` is the part of the bitmap to draw, as fractions of its width and height from its top-left ([§4.9](../04-drawing/09-images-shaders-and-effects-on-nodes.md)). |
| `vertexColors` | `number[]` | Per-anchor colors, drawn only when the node has a fill. |
| `label` | `string` | Text laid over the node in a sans-serif at font size 11, starting 6 right of and 14 below the pose's `x` and `y`. |
| `text` | Anything but `null` or `undefined` | Suppresses the `label` overlay. |
| `background`, `border` | `Fill | null`, `Stroke | null` | A group's box. Read on a group only. |

- **`'inherit'`** takes the same field of the nearest ancestor, mark or group, whose own field is not
  `'inherit'`. With no such ancestor the fill or stroke is none. `INHERIT` from `@weasel-js/paint` is the
  constant.
- **The label overlay** is drawn over a group's children as well. It is skipped when the matched painter
  draws its own label, when the node is drawn at a level-of-detail rung other than `'full'`, and when the
  pose has no numeric `x` and `y` and is not a path, whose bounds' corner stands in for them.
- **core has no text painter.** `data.text` only turns the label overlay off here. `@weasel-js/text-tools`
  registers the painter that draws it ([§6.10](../06-editing/10-text-on-a-canvas.md)).
- **`kit:shape`'s four names are not `SHAPE_KINDS`.** That export is the kit's table of built-in shape
  kinds for tools and insert previews, which also holds `line`, `pen`, `pencil`, `lasso`, and `image`.

## Flags

| Flag | Default | Covers | What it does | Written by |
|---|---|---|---|---|
| `pickable` | `true` | The node | `false` makes it transparent to picking: a click on it lands on whatever is behind, normally its own container. It still paints, still clips, and can still be selected by id. | `add` only |
| `hidden` | Absent: shown | The node and its subtree | Not drawn. Picking, area selection, select-all, snapping, and the selection pass over it, and an SVG export writes it with `display="none"`. It can still be edited. | `add`, `setHidden` |
| `locked` | Absent: unlocked | The node and its subtree | Still drawn. Picking and area selection pass over it, the selection drops it, and every edit to it throws. | `add`, `setLocked` |

A flag is stored only while it is off its default: `node.hidden` and `node.locked` are `true` or absent, and
`node.pickable` is `false` or absent.

### The answers

| Member | Signature | True when |
|---|---|---|
| `scene.isHidden` | `(id: NodeId) => boolean` | Its own layer is hidden, or it or an ancestor carries `hidden`. |
| `scene.isLocked` | `(id: NodeId) => boolean` | It or an ancestor carries `locked`, or it or an ancestor is tagged to a locked layer. |

- **A hidden layer hides only the nodes tagged to it.** A child tagged to another layer still draws. A hidden
  node hides its whole subtree, whatever layers it spans.
- **A lock covers the whole subtree**, whatever layers the descendants are tagged to.
- **A page or the page run ignores layer locks.** Only its own `locked` counts, so locking the layer a page
  is tagged to locks neither the page nor, through it, what is on the page
  ([§3.10](10-pages.md)).
- **An id not in the scene is neither hidden nor locked.**
- **The selection never holds a hidden or a locked node**, whoever writes it
  ([§3.16](16-selection.md)).

### Setting them

`scene.setHidden(id, hidden)` and `scene.setLocked(id, locked)` each take a `NodeId` and a boolean.

- Each is one undo step. Setting what the node already has records nothing.
- Neither is ever refused by a lock, the node's own or its layer's.
- Hiding or locking drops the subtree from the selection.
- An id not in the scene throws `SceneMembershipError`.
- `pickable` has no setter. It is stated at `add`.

### `unlocked`

```ts
scene.unlocked<T>(fn: () => T): T
```

An edit to a locked node throws and records nothing. So does an `add` under a locked parent or onto a locked
layer, a `move` into a locked parent, and a `remove` that would take a locked node with it
([§3.12](12-changing-a-scene.md)). `unlocked` runs `fn` with that guard lifted, for node
locks and layer locks alike, and returns what `fn` returns. It is for a programmatic edit that has to reach
a locked node.

- Calls nest. The guard comes back when the outermost `fn` ends, whether it returns or throws.
- Edits inside are recorded as usual. Combine it with `untracked` for a write that is not an edit, as a
  [stream](20-streaming.md) does.
- Undo and redo never need it, and neither do `setHidden`, `setLocked`, the initial nodes of a new scene, or
  `loadState`.

### Reading the flags without a scene

The scene's two answers come from one module, which a walk over many nodes, or a reader holding only part of
a scene, can call directly.

| Function | Signature | Answers |
|---|---|---|
| `drawnParts` | `(node: PartsNode, layerDraws: boolean) => DrawnParts` | What of a node is drawn by its own flags and whether its layer draws, as bits: `DRAWS_SELF` for its own paint and `DRAWS_CHILDREN` for what is under it. A hidden node draws neither, one on a layer not drawn only its children, and one that consumes its children only itself. For a walk going down. |
| `partsAtRung` | `(parts: DrawnParts, pick: { rung, skip } \| null) => DrawnParts` | `parts` once a level-of-detail rung is chosen. A rung that skips children answers `DRAWS_SELF` with `DRAWS_STAND_IN`: the node's paint is drawn in each copy in place of its children. |
| `nodeGates` | `(scene: GateSource, layerDraws?: (layer: string) => boolean) => NodeGates` | The gates over `scene` as it stands now: `hidden(id)`, `locked(id)`, `structure(id)`, and `parts(id)`, which is `drawnParts` with ancestors counted and `layerDraws` saying which layers draw (default, those the scene shows). Each takes an id or the node a walk already holds. Ancestor answers are remembered, so build one per walk and a fresh one after an edit. |
| `isNodeHidden` | `(scene: GateSource, id: NodeId) => boolean` | `NodeGates.hidden` for one id. |
| `isNodeLocked` | `(scene: GateSource, id: NodeId) => boolean` | `NodeGates.locked` for one id. |
| `hidesSubtree` | `(node: { hidden?: boolean }) => boolean` | Whether the node's own flag hides it and its subtree. A walk from the roots down prunes on it. |
| `hiddenLayerIds` | `(scene: { layers? }) => Set<string> | null` | The ids of the layers that hide what is on them, or `null` when none does. |

A `GateSource` is `{ layers?: readonly GatedLayer[]; get(id): GatedNode | undefined }`, and a `Scene` is one.
Only a layer with an explicit `visible: false` hides. `structure` is true for a page or the page run, which
[§3.10](10-pages.md) covers with `isPageStructure`, `withoutPageStructure`, and
`contentRoots` from the same module.

## Declarations a node can carry

Each is optional, and each belongs to a later section.

| Field | Type | What it does | Setter | Section |
|---|---|---|---|---|
| `dependsOn` | `readonly NodeId[] | 'children'` | The nodes this node's geometry is computed from, in order. `'children'` means its own children, in child order. Removing a node removes every node that names it here. | `setDependsOn` | [§3.7](07-derived-nodes.md) |
| `derivePose` | `DerivePoseFn<TPose, TData, TLayer>` | Computes the node's pose from its dependencies. Bounds, hit-testing, snapping, and layout read the result. `null` falls back to the authored `pose`. | None | [§3.7](07-derived-nodes.md) |
| `derivePath` | `DerivePathFn<TPose, TData, TLayer>` | Computes the node's path from its dependencies. It supplies the outline for painting and picking. `null` draws nothing. | None | [§3.7](07-derived-nodes.md) |
| `consumesChildren` | `boolean` | Its children are the operands of its own geometry and are drawn only through it. | None | [§3.7](07-derived-nodes.md) |
| `clip` | `NodeClip`, which is `'outline'` | Clips the children to the node's own outline. | `setClip` | [§3.8](08-what-a-container-does-for-its-children.md) |
| `clipFromPose` | `ClipFromPoseFn<TPose>` | A clip path computed from the pose on each render. `null` is no clip, an empty path clips everything out, and it wins over `clip`. | None | [§3.8](08-what-a-container-does-for-its-children.md) |
| `copiesFromPose` | `CopiesFromPoseFn<TPose, TData, TLayer>` | Draws the subtree again under each affine it returns, on top of the original. | None | [§3.8](08-what-a-container-does-for-its-children.md) |
| `units` | `UnitScope` | The units its children are shown, typed, and snapped in ([§2.5](../02-foundations/05-numbers-with-units.md)). | `setUnits` | [§3.8](08-what-a-container-does-for-its-children.md) |
| `lod` | `NodeLod` | Which representation the node draws at each size on screen. | `setLod` | [§3.8](08-what-a-container-does-for-its-children.md) |
| `layout` | `LayoutStrategy<TPose>` | How the node arranges its children. | `setLayout` | [§3.9](09-layout.md) |
| `page` | `PageInfo` | Makes the node a page. | `setPage` | [§3.10](10-pages.md) |
| `pageRun` | `PageRunInfo` | Makes a root the page run. | `setPageRun` | [§3.10](10-pages.md) |

- **Every one can be stated at `add`.** The scene has a setter only where the table names one.
- **`NodeLod`** is `readonly { as: RungId; fromPx: number }[]`. A `RungId` is a string: `'full'`, `'box'`,
  `'none'`, or a rung the node's painter declares.
- **Five of them hold functions or objects a save cannot write:** `clipFromPose`, `copiesFromPose`,
  `derivePath`, `derivePose`, and `layout`. A saved scene names each by its key in the scene's registry
  ([§3.19](19-saving-and-loading.md)).

## Read from

`packages/core/src/core/scene/` (`nodeTypes.ts`, `types.ts`, `statedFields.ts`, `treeShape.ts`,
`treeReads.ts`, `treeEdits.ts`, `fieldEdits.ts`, `nodeFlags.ts`, `nodeGates.ts`, `lockGuard.ts`,
`declaredFieldSetters.ts`, `nodeFnTypes.ts`, `nodeFnFields.ts`, `nodeLod.ts`, `anyScene.ts`,
`inheritedPaint.ts`, `sceneState.ts`, `nodeStore.ts`, `scene.ts`, and the tests `scene.nodes.test.ts`,
`scene.nodeFlags.test.ts`, `scene.lock.test.ts`, and `scene.layout.test.ts`), `packages/core/src/canvas/`
(`defaultDrawOne.ts`, `NodeShape.ts`, `nodeShapeRegistry.ts`, `pickWalk.ts`, `pressTarget.ts`,
`deps/hitTestArea.ts`, `deps/enteredGroup.ts`, and the painters under `nodeShapes/`),
`packages/core/src/core/shapeKinds.ts`, `packages/core/src/domains/paths/shapeGenerator.ts`,
`packages/core/src/barrel/scene.ts` and `packages/core/src/import-shims/engine.ts` for the import paths,
`packages/routing/src/vocabulary.ts`, `packages/paint/src/resolvePaint.ts`, and
`packages/renderer/src/images/imageCache.ts` (2026-12-12).

Not yet covered here, and still to be read from the source: the properties trait beside the node types
(`createNodeProperties`, `NodePropertiesEntry`, and the default entries), the ops that set the flags
(`createSetHiddenOp`, `createSetLockedOp`), and how a level-of-detail box is painted for each kind.
