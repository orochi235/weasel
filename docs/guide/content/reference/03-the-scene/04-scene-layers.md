---
packages: [core]
---

# 3.4 Scene layers

A **scene layer** is a named band of a scene's nodes. Every node carries a `layer` tag naming one, and the
scene holds a record per layer, in the order the layers paint: who is visible, who is locked, and which is
drawn as a parallax plane or kept as annotations. A layer groups nodes; it has no pose and is not a node.

Everything here is exported from the root of `@weasel-js/core`, and the types and the gate functions from
`@weasel-js/core/engine` as well. None of it needs React.

A node's own `hidden` and `locked` flags are [§3.2](02-nodes.md#flags); the tree a layer cuts across
is [§3.3](03-the-tree.md). Declaring a scene's layers is `systemLayers` in
[§3.1](01-a-scene.md#making-one). A scene layer is not a **render layer**, which is a draw function in a
slot of a canvas ([§4.5](../04-drawing/05-render-layers-and-slots.md)); [the last section](#not-render-layers)
says how one is read in terms of the other. The guide teaches layers in
[Chapter 5](../../05-the-scene-tree.md).

## A layer record

`scene.layers` is the stack as `readonly LayerRecord<TLayer>[]`, bottom first. It is a live view: it shows
every later edit.

```ts
type LayerRecord<TLayer extends string> = SystemLayerRecord<TLayer> | UserLayerRecord<TLayer>;

interface LayerRecordBase<TLayer extends string> {
  readonly id: TLayer;
  readonly visible: boolean;
  readonly locked: boolean;
  readonly parallax?: ParallaxOptions;
  readonly annotation?: boolean;
}
```

| Kind | Adds | Where it comes from | What may change |
|---|---|---|---|
| `'system'` (`SystemLayerRecord`) | nothing | `systemLayers` when the scene is made. The set is fixed and names the app's own bands, so it is the `TLayer` union. | Visibility, lock, parallax, and position. It cannot be renamed or removed. |
| `'user'` (`UserLayerRecord`) | `name: string` | `scene.addLayer` at runtime. | Everything, including its name, and it can be removed. |

| Spec field | `SystemLayerSpec` | `AddLayerSpec` | Default |
|---|---|---|---|
| `id` | Yes | Yes | Required. A duplicate throws. |
| `name` | No | Yes | Required on a user layer. |
| `visible` | Yes | Yes | `true` |
| `locked` | Yes | Yes | `false` |
| `parallax` | Yes | Yes | Absent: the layer moves with the camera. |
| `annotation` | Yes | Yes | Absent: the layer is content. |
| `index` | No | Yes | The top of the stack. |

A scene made from a flat list (`createScene({ items })`) has one system layer, `'default'`; its type is
`DefaultLayer`.

## Order

The stack's order is paint order: `layers[0]` paints first, under everything else. Render order is
layer-major, so every node on a lower layer paints before any node on a higher one, and within a layer nodes
paint in tree preorder ([§3.3](03-the-tree.md)). `scene.nodesOnLayer(layer)` answers one
layer's nodes in that order.

- **The layer floor.** A child may sit on its parent's layer or any layer above it, never below. `add`,
  `move`, `setLayer`, and `moveLayer` each throw rather than let a child paint under its own parent.
- **A child on a higher layer is still a child.** It paints in its own layer's pass, above the parent, and
  stays under the parent for hit-testing, moves, and reparenting.

## Layer edits

Each is one undoable step, and each throws on a layer id the scene does not hold.

| Method | What it does | Records nothing when | Throws when |
|---|---|---|---|
| `setLayerVisible(layer, visible)` | Shows or hides the layer. Hiding drops its nodes from the selection. | The layer already has that value. | |
| `setLayerLocked(layer, locked)` | Locks or unlocks the layer. Locking drops its nodes from the selection. | The layer already has that value. | |
| `setLayerParallax(layer, parallax)` | Sets the layer's parallax, or clears it with `undefined`. | The value equals the one held. | |
| `addLayer(spec)` | Adds a user layer at `spec.index`, or on top. | | A layer already has the id. |
| `removeLayer(layer)` | Removes a user layer and every node tagged to it. | | The layer is a system layer. |
| `renameLayer(layer, name)` | Renames a user layer. | The name is unchanged. | The layer is a system layer. |
| `moveLayer(layer, index)` | Moves the layer to `index` in the stack. | The layer is already there. | The move would put a child below its parent's layer, or `index` is `NaN`. |

- **An index is held to the stack.** `addLayer` and `moveLayer` truncate `index` to an integer and hold it to
  either end, `±Infinity` included.
- **`removeLayer` cascades.** Removing a node removes what derives from it
  ([§3.3](03-the-tree.md)), so nodes on other layers that depend on a node of this one go with
  it. The whole removal is one undo step, and a lock on the layer does not stop it.
- **Layer edits ignore the lock.** Locking, unlocking, hiding, moving, and removing a locked layer all work.
- **An animated parallax writes inside `scene.untracked`,** so no frame becomes an undo step
  ([§3.12](12-changing-a-scene.md)).

### Moving a node between layers

`scene.setLayer(id, layer)` retags a node. On a container it cascades: every descendant moves to the same
layer, in one undo step. Setting the layer a node already has records nothing, and retagging below the
parent's layer throws. The op form is `ops.setLayer({ id, from, to })` from `@weasel-js/core/ops`
(`createSetLayerOp`, `SetLayerArgs`); successive changes to one node coalesce into one undo entry unless the
op is given its own `coalesceKey`.

## Hidden and locked

A layer's `visible` and `locked` combine with each node's own flags into two answers, computed in one place.

| A node is | When |
|---|---|
| **Hidden** (not drawn) | Its own layer is not visible, or it or any ancestor carries `hidden`. |
| **Locked** (out of reach) | It or any ancestor carries `locked`, or it or any ancestor sits on a locked layer. |

- **A hidden layer hides only the nodes tagged to it.** A child tagged to a visible layer still draws when
  its parent's layer is hidden. A node's own `hidden` flag is the one that hides a whole subtree.
- **A lock covers the whole subtree,** whatever layers the subtree spans.
- **A locked layer still paints.** Its nodes are out of reach: picking and area selection pass over them, the
  selection drops them, and every node mutation on them throws
  ([§3.12](12-changing-a-scene.md)).
- **Pages ignore layer locks.** For a page or the page run only its own `locked` flag counts, so locking the
  paper's layer locks neither the pages nor what is on them ([§3.10](10-pages.md)).

`scene.isHidden(id)` and `scene.isLocked(id)` give both answers for one node. `nodeGates(scene)` gives them
for a walk over many, and `hiddenLayerIds(scene)` answers the ids of the layers that are not visible, or
`null` when every layer is; [§3.2](02-nodes.md#reading-the-flags-without-a-scene) lists the family. An id
the scene does not hold is neither hidden nor locked.

## Annotation layers

A layer flagged `annotation: true` holds aids, such as measurements and notes, rather than content. Its
nodes draw on the canvas, save with the scene, and undo with it. Everything that asks "what is the
document?" leaves them out:

| Reader | What it does with an annotation layer |
|---|---|
| Content picking and area selection on a canvas | Pass through its nodes. |
| Select all (`@weasel-js/editing`) | Skips its nodes. |
| Path snapping | Does not snap to its marks. |
| SVG export (`@weasel-js/svg`) | Leaves its nodes out. |
| `renderSceneToPixels` | Leaves the layer out unless `annotations: true` is passed. |
| Sampling a color from the canvas | Samples the document without it. |

The flag is set when the layer is declared and has no setter on the scene.

| Function | Answers |
|---|---|
| `isAnnotationLayer(layer)` | Whether a layer record carries the flag. `undefined` answers `false`. |
| `annotationLayerIds(layers)` | The ids of the annotation layers, as a `Set`. |
| `isAnnotationNode(scene, id)` | Whether the node's own layer is an annotation layer. |

All three take the narrow `AnnotationFlag` shape (`{ id, annotation? }`), so a serialized layer list can be
asked as well as a live one.

## Parallax on a layer

A layer with `parallax` is drawn through a view derived from the camera's (`deriveParallaxView`), and picked
through the same one.

```ts
interface ParallaxOptions {
  pan: ScalarOrXY;
  zoom?: ScalarOrXY;
  anchor?: { x: number; y: number };
}

type ScalarOrXY = number | { x: number; y: number };
```

| Field | Default | Meaning |
|---|---|---|
| `pan` | Required | The fraction of the camera's translation the layer follows: 1 moves with the scene, 0 stays fixed on the screen, and more than 1 leads. |
| `zoom` | 1 | The same for scale, as an exponent on the camera's zoom: 0 holds the layer at scale 1, and 2 gives a camera at 2 a layer at 4. A flipped camera axis stays flipped. |
| `anchor` | `{ x: 0, y: 0 }` | The camera position (`view.x`, `view.y`) at which every plane lines up. |

`pan: 1` with `zoom: 1` is the camera's own view. The scene keeps the options by reference, as it keeps a
pose, so replace them through `setLayerParallax` and never write into them. Derived views and parallax planes
outside a scene are [§4.8](../04-drawing/08-views-within-a-canvas-and-parallax.md).

## Saved layers

`scene.toJSON()` writes the stack in order as `SerializedLayer` records: the `SystemLayerSpec` fields, plus
`kind` and, on a user layer, `name`. A record with no `kind` loads as a system layer, which is what every
layer was in a snapshot written before user layers existed. The rest of the saved shape is
[§3.19](19-saving-and-loading.md).

## Not render layers

A canvas paints a scene as one render layer per scene layer, keyed `scene:<layer id>`. A view's
`layerVisibility` and `layerOrder` name render layers by those keys, and they change what that one view
paints without touching the scene: nothing is recorded, saved, or shared with another canvas. Picking, area
selection, and select all on that view skip a scene layer the view does not paint.

| Setting | Lives in | Undoable | Saved | Seen by |
|---|---|---|---|---|
| `setLayerVisible`, `moveLayer` | The scene | Yes | Yes | Every canvas on the scene |
| A view's `layerVisibility`, `layerOrder` | The canvas | No | No | That view |

## Read from

`packages/core/src/core/scene/`: `layerTypes.ts`, `layerStack.ts`, `layerOps.ts`, `annotation.ts`,
`nodeGates.ts`, `stackIndex.ts`, `renderOrder.ts`, `trivialScene.ts`, `serializedTypes.ts`, and `types.ts`
(`setLayer`, `nodesOnLayer`); `packages/core/src/core/ops/setLayer.ts`;
`packages/core/src/core/viewport/parallax.ts`; `packages/core/src/canvas/sceneView/sceneLayerPaint.ts`,
`scenePickSource.ts`, `renderSceneToPixelsTypes.ts`, and `SceneCanvas/useSceneColorAt.ts`;
`packages/core/src/domains/paths/pathSnap/sceneIndex.ts`; `packages/editing/src/actions/edit/selectAll.ts`
and `packages/svg/src/export/sceneSvgWalk.ts` for the annotation readers; and `packages/core/src/barrel/scene.ts`
and `import-shims/engine.ts` for the exports (2026-12-12). Signatures and doc comments were read, and the
function bodies of the layer edits and gates.

The layer list panel that edits this stack is ui's `<LayerList>`, given its props by `useSceneLayerList` in
`@weasel-js/ui-canvas` ([§11.7](../11-app-chrome/07-components-bound-to-a-scene.md)).
