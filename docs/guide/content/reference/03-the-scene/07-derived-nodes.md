---
packages: [core]
---

# 3.7 Derived nodes

A **derived node** computes its geometry from other nodes instead of storing it. It names what it reads in
`dependsOn`, and a `derivePose`, a `derivePath`, or both answer its pose and its path from those nodes each time
they are read. The scene keeps every derivation current: it reruns one when something it read has changed,
removes a dependent with the node it depends on, and saves each derivation by its key in the scene's registry.
This page covers the fields, how a derivation is read and when it reruns, followers, envelopes, boolean groups,
paths painted in parts, path effects, and how a derivation is saved.

| Names | Import from |
|---|---|
| `dependsOn`, `derivePose`, `derivePath`, `consumesChildren`, `setDependsOn`, `removalClosure`, `registry` | Fields of a node and of an `add` spec; members of a `Scene` |
| `DerivedDep`, `DerivePathFn`, `DerivePoseFn`, `Bivariant`, `SceneRegistry`, `PoseSource`, `PosedNode`, `derivedPose`, `derivedDepOf`, `documentDepOf`, `documentPose`, `effectivePose`, `definesFrame`, `isEnvelope`, `resolveDerivedPath`, `sourcesOf`, `UNION_OF_CHILDREN`, `unionOfChildren`, `BOOLEAN_OF_CHILDREN`, `booleanOfChildren`, `booleanOpOf`, `BooleanShapeOp`, `booleanOfPaths`, `isFollower`, `followerHome`, `pasteboardOn`, `rehomedFollowers` | `@weasel-js/core` and `@weasel-js/core/engine` |
| `DerivedPart`, `pathFromParts`, `derivedPartsOf`, `resolvePartPaint`, `PATH_EFFECT`, `PATH_EFFECT_KINDS`, `isPathEffectKind`, `pathEffectOf`, `pathEffectNode`, `pathEffectParts`, `createPathEffectDerivations`, `registeredPathEffects`, `textAlongParts`, `PathEffect` and its kinds, `PathEffectOptions`, `PathEffectDerivations`, `EffectSource`, `EffectSourceReader`, `EffectItem`, `EffectBand` | `@weasel-js/core` and `@weasel-js/core/engine` |
| `unionOfChildrenVia`, `booleanGroupFields`, `SetDependsOnArgs`, `sceneDepLookup`, `followerMove`, `followerMoves`, `followerOpsFor`, `followerMoveOps`, `FollowerMove`, `PATH_EFFECT_DERIVATIONS`, `withPathEffectsRegistry`, `readEffectSource`, `noteFontRead`, `effectSourceFor`, `effectsShowing`, `EffectSourceRole`, `sourcesHiddenBy`, `hiddenSourcesTakenWith`, `useEffectSourcesLayer` | `@weasel-js/core` |
| `setDependsOn` (the op) | `@weasel-js/core/ops` |

Nothing here needs React except `useEffectSourcesLayer`, a render layer for the canvas.
`@weasel-js/core/engine` is the half of core that loads no 2D stack; the names listed under `@weasel-js/core`
alone are not in it.

How a derived pose takes its place among a node's poses, and which containers are frames, is
[§3.5](05-poses-and-frames.md); a pose descriptor, which `unionOfChildrenVia` reads boxes through, is
[§3.6](06-pose-descriptors.md). Clipping, copies, and units are
[§3.8](08-what-a-container-does-for-its-children.md), layout is
[§3.9](09-layout.md), and pages are [§3.10](10-pages.md). Overrides, which win
over a derivation, are [§3.15](15-overrides.md). The snapshot codec is
[§3.19](19-saving-and-loading.md). The geometry of each path effect and the tools that make one
are [§6.9](../06-editing/09-path-effects-and-warps.md); the boolean shape tools are
[§6.7](../06-editing/07-booleans.md). Diagram edges and their labels, the kit's
connectors, are [§10.3](../10-other-spaces/03-diagrams.md).

## Declaring a derivation

| Field | Type | Meaning |
|---|---|---|
| `dependsOn` | `readonly NodeId[] | 'children'` | What the node's geometry is computed from, in order. `'children'` is the node's own children, in child order. Absent or empty: the geometry is authored. |
| `derivePose` | `DerivePoseFn<TPose, TData, TLayer>` | Answers the node's pose. `null` falls back to the stored `pose`. |
| `derivePath` | `DerivePathFn<TPose, TData, TLayer>` | Answers the node's path, which it paints and picks by. `null` draws nothing. |
| `consumesChildren` | `boolean` | Its children are the operands of its own geometry: see [Boolean groups](#boolean-groups). |

```ts
type DerivePoseFn<TPose, TData = unknown, TLayer extends string = string> = Bivariant<(
  node: Node<TData, TLayer, TPose>,
  deps: readonly (DerivedDep<TPose, TData, TLayer> | undefined)[],
) => TPose | null>;

type DerivePathFn<TPose, TData = unknown, TLayer extends string = string> = Bivariant<(
  node: Node<TData, TLayer, TPose>,
  deps: readonly (DerivedDep<TPose, TData, TLayer> | undefined)[],
) => Path | null>;
```

`Bivariant<F>` checks `F`'s parameters as a method's are checked, so a `Scene<D, L, MyPose>` is a
`Scene<unknown, string, unknown>`: a function for an unrelated pose is still rejected, one for a narrower pose
is not.

- **`deps` is in `dependsOn` order.** A derivation reads its dependencies by position, so `[b, a]` is not
  `[a, b]`; a diagram edge reverses when its ends swap.
- **A missing dependency arrives as `undefined`.** That covers an id removed since, and an id not yet in the
  scene: ids in `dependsOn` need not exist, and one that appears later invalidates the node.
- **The two functions share one `dependsOn`.** A node that declares both derives its pose and its path from the
  same list.
- **A derivation is a function, and functions are not data.** An `add` spec takes the live function, and the
  scene finds its registry key from it ([Saving a derivation](#saving-a-derivation)).

### `DerivedDep`

One dependency as a derivation is handed it.

| Member | Meaning |
|---|---|
| `node` | The node itself, so a derivation can read its `data` and `layer`. |
| `pose` | Its pose override, else its own derived pose, else its stored pose: the `effectivePose` answer. |
| `path` | The path its override shows it by, else the path it derives, else `null`. Resolved on first read. Read it to place something along a dependency, such as a label on a routed edge. |
| `inherited` | What its `'inherit'` fill and stroke take from its containers, or `undefined`. |
| `children` | Its children as dependencies, in the frame its own pose is in. Resolved on each read; absent where the lookup cannot list them. |
| `scene` | The scene it was read from, whose painters give its outline. Absent on a dependency built by hand. |

- **A dependency is read in the deriving node's frame.** Where the scene's composition composes frames
  ([§3.5](05-poses-and-frames.md#composition)), a dependency stored under another frame has its `pose` rebased
  into the frame the deriving node is stored in, and its `path` and `children` carried by the same change. A
  node deriving from `'children'` reads them as they are, since an envelope shares its children's frame.
- **A deriving node in a singular frame** reads dependencies in the same frame as stored. Dependencies
  from other frames supply their world poses and paths.

## Reading derived geometry

| Function | Answers |
|---|---|
| `effectivePose(source, node)` | The pose to draw, pick, and measure at: the override, else `derivedPose`, else the stored pose. |
| `documentPose(source, node)` | The same with no override counted at any link of the dependency chain, so a derived node holds still while something it reads is dragged. |
| `derivedPose(source, node)` | The derived pose alone, or `null` when the node has no `derivePose`, nothing to derive from, or its `derivePose` returned `null`. |
| `derivedDepOf(source, id, reader?)` | `id` as a derivation is handed it, or `undefined` for an id not in `source`. With `reader`, rebased into `reader`'s frame. |
| `documentDepOf(source, id, reader?)` | The same at the poses, paths, and data the document holds. The reading an edit pass wants. |
| `resolveDerivedPath(node, depOf, childrenOf, memoSlot?, scope?)` | `node`'s derived path, or `null` when it derives from nothing or its `derivePath` has nothing to draw. |
| `sceneDepLookup(scene, toPose?)` | `(id) => DerivedDep | undefined` over a scene, at the pose each node is painted at. |

`source` is a `PoseSource<TPose>`: `overrides`, `get`, `childrenOf`, and an optional `composition`, which a `Scene`
satisfies. A `documentOf` view is read as the document by every function above
([§3.15](15-overrides.md#reading-the-document-under-overrides)).

- **A derived pose is what the node is at.** Bounds, hit-testing, selection chrome, snapping, and layout all read
  it through `effectivePose`. A derived path reaches only the painter and the picker.
- **An override wins over a derivation,** and a dependency's override reaches its dependents in the frame it is
  published.
- **`setPose` on a derived node still writes the stored pose.** Nothing reads it while the derivation answers,
  and it is what the node falls back to when the derivation answers `null`.
- **A chain resolves bottom-up.** Each dependency is read through `effectivePose`, so a group of groups, or a
  label on an edge on a moving node, is current in one read.
- **`resolveDerivedPath`'s `memoSlot`** separates a `depOf` that answers other poses than the scene's own, since
  the memo cannot see which lookup filled it. `scope` is the scene or lookup the node is read from, so a node of
  the same id in another scene is not taken for a cycle.

## When a derivation reruns

Each derivation is memoized on the deriving node, keyed on the node object and its stored `pose` and `data`
references and on in-place scene field writes. Effective and document readings keep separate slots. A memo hit then re-checks what the derivation
read, so a change nobody pushed is still seen.

| Recorded per dependency | Compared by |
|---|---|
| The node | Identity, so a restored clone is a different dependency |
| Its pose | Value, since a drag's override rewrites one pose buffer in place |
| Its `data` | Reference |
| Its scene fields, such as `locked` and `layer` | Revision of in-place field writes |
| Its `path`, only if the derivation read it | Reference |
| Its `inherited` paint, only if read | Reference |
| Its `children`, only if read | The same record, recursively |

- **Pushes as well as pulls.** A recorded edit drops the memo of every node that transitively depends on what it
  touched: a pose, data, or layer write, a reparent, an add, or a removal, including one in a dependency's
  ancestors, since under a composing composition those move it. A `'children'` container is invalidated by a
  walk up the parent chain instead.
- **Outside reads.** A derivation that reads something that lands asynchronously, such as glyph outlines, records
  the outside generation and reruns when it moves. `noteFontRead()` notes such a read from inside a derivation.
- **Cycles.** `dependsOn` is not validated. A derivation that reaches itself answers `null` at whichever node
  closes the cycle, so that node takes its stored pose or draws no path, and nothing computed on the way is
  cached.
- **A derivation that throws** throws again on the next read, rather than pairing its old value with new
  dependencies.

## Changing and removing

`scene.setDependsOn(id, dependsOn)` points a node at other dependencies, or switches a container between an id
list and `'children'`, as one undo step. `undefined` drops the declaration.

- It throws for an id not in the scene and on a locked node. Declaring what the node already declares records
  nothing.
- It drops the node's own memo and those of everything deriving from it.
- On a path effect it also moves `data.pathEffect.foundHidden` to the sources' new positions, in the same step
  ([Path effects](#path-effects)).
- The op is `setDependsOn` from `@weasel-js/core/ops`, taking `SetDependsOnArgs`:
  `{ id, from, to, label?, coalesceKey? }`, where `from` and `to` are `readonly string[] | 'children' | undefined`.

**Removing a node removes what derives from it.** `scene.remove(id)` takes `id`, its subtree, every node naming
any of those in `dependsOn`, and those nodes' subtrees, transitively, as one undo step that restores all of them
in place. `scene.removalClosure(ids)` answers that set without removing it ([§3.3](03-the-tree.md#what-a-removal-takes)).
`'children'` is the exception: a container outlives the children it derives from, and an emptied one is still a
container.

`sourcesOf(node)` answers the ids a node names in `dependsOn`, in order, and none for `'children'` or no
declaration.

## Followers

A **follower** is a node whose `dependsOn` names at least one id. Diagram edges, which route between the nodes
they name, and edge labels, which station themselves along an edge's path, are followers built on these fields
in `@weasel-js/diagram`. In a paged scene a follower lives where what it follows is.

| Function | Answers |
|---|---|
| `isFollower(node)` | Whether `dependsOn` is a non-empty id list. |
| `followerHome(scene, node, pageOf?)` | The node a follower belongs under: the page every node it follows is on, else the page run when they span pages or one is on none. `null` for a node that follows none, and in a scene without pages. |
| `pasteboardOn(scene)` | Whether the page run lets content sit outside every page. `false` without pages. |
| `rehomedFollowers(scene, landed)` | For an edit landing each node in `landed` (id to page id, or `null` for none), a map from each follower that must move to the node it moves into: one outside what lands whose page the rule changes, and one under a landed node whose page by the rule is not the one that node lands on. A landing that changes neither a nested follower's page nor the page of anything it follows leaves it where it is. |
| `landedRootOf(scene, landed, id)` | The nearest node of `landed` that `id` lies under, or `null`: which landing carries a nested follower `rehomedFollowers` moves. The edit leaves that follower, and what it holds, to the follower's own move, at the world place the edit carries it to. |
| `followerMove(scene, id, into)` | The move of follower `id` into `into` that keeps its world place, or `null` when `into`'s frame is singular. |
| `followerMoves(scene, landed)` | Every such move for an edit, or `null` when any one cannot keep its place, so the edit refuses whole. Read before the edit applies. |
| `followerOpsFor(scene, landed, label)` | Those moves as ops, or `null`. |
| `followerMoveOps(moves, label)` | A reparent op and a set-pose op per `FollowerMove`: `{ id, parent, into, from, to }`. |

- **A follower of a follower** lands on the same page whichever is resolved first. A cycle of followers goes to
  the page run.

## Envelopes

An **envelope** is a container whose pose derives from its children: `dependsOn: 'children'` and a
`derivePose`. `isEnvelope(node)` tests for it and `definesFrame(node)` is its opposite; why an envelope is not a
frame is [§3.5](05-poses-and-frames.md#frames-and-envelopes).

| Name | What it is |
|---|---|
| `unionOfChildren(node, deps)` | The axis-aligned union of the members' poses, so a turned member counts by the extent of its ink. A rect container keeps its extra pose fields and drops its turn and transform. `null` for no members, and for any member whose pose is not a rect. |
| `UNION_OF_CHILDREN` | `'kit:unionOfChildren'`, its registry key, which every scene holds. |
| `unionOfChildrenVia(descriptor)` | A `DerivePoseFn` reading each member's box through a pose descriptor and answering through `descriptor.fromBounds`. `null` for no members. |

- **An emptied envelope keeps its stored pose** rather than collapsing to a zero box at the origin.
- **A scene whose poses are not rects** gets `null` from `unionOfChildren`, so its containers stay where they were
  authored. Register `unionOfChildrenVia(itsDescriptor)` under `UNION_OF_CHILDREN` to make them follow; the
  consumer's entry wins over the kit's.

## Boolean groups

A **boolean group** is a mark whose path is a boolean of its children's outlines, while the children stay nodes
the user can enter the group to edit. It has no kind of its own: `booleanGroupFields()` answers the fields that
make one, for `scene.add` beside its layer, pose, parent, and data.

| Field | Value |
|---|---|
| `kind` | `'mark'` |
| `consumesChildren` | `true` |
| `dependsOn` | `'children'` |
| `derivePath` | `booleanOfChildren` |
| `derivePose` | `unionOfChildren` |

- **`data.boolean` names the operation**: `'union'`, `'intersect'`, `'subtract'`, or `'exclude'`.
  `booleanOpOf(data)` reads it and answers `'union'` for anything else.
- **Operands run back to front,** so subtract takes everything in front from the backmost child.
- **A group among the children is one operand,** the union of everything it shows, cut to its own clip. A hidden
  child is no operand. With no outline among them the path is `null` and the group draws nothing.
- **With one operand** the group paints that outline in its own `data.fill` and `data.stroke`, not the
  operand's.
- **`consumesChildren`** keeps the render walk from painting the children, and keeps a press, a region select, or
  select-all from reaching one unless the node, or a group inside it, is entered. A node that consumes its
  children is entered as a group is.
- The pose given to `add` is a placeholder; the pose follows the children's.
- `BOOLEAN_OF_CHILDREN` is `'kit:booleanOfChildren'`, held by every scene. `booleanOfPaths(op, paths)` is the
  boolean over plain paths.

## Paths in parts

A derivation answers one `Path`, which picking, bounds, and every reader of `DerivedDep.path` see. A derived path
that paints in several fills and strokes, such as a tween's steps, is made with `pathFromParts`.

```ts
interface DerivedPart {
  path: Path;
  fill?: Fill | Inherit | null;
  stroke?: Stroke | Inherit | null;
}
```

| Function | Answers |
|---|---|
| `pathFromParts(parts)` | One path holding every part's outline, with the parts remembered against it. `null` for no parts. |
| `derivedPartsOf(path)` | The parts `path` was made from, or `undefined` for any other path. |
| `resolvePartPaint(part, own, inherited?)` | `{ fill, stroke }` as painted: the part's `INHERIT` takes the node's own `data`, whose `INHERIT` takes `inherited`, its container's. |

- **A part's fill and stroke are read as a node's are:** absent paints none.
- **The joined outline keeps each part's area.** Parts whose contours each wind one way are wound alike and
  joined under `nonzero`; a set with an `evenodd` part or a hole is unioned, with open subpaths kept as outline
  that fills nothing.
- **The parts live as long as the path does,** in the derivation's memo. A one-part path is a copy of the part's
  path, so another holder of that path is not taken for a painted one.
- The `'kit:derived'` painter paints a node with a non-empty `dependsOn` and a `derivePath`: one command per part,
  or the whole path in the node's `data.fill` and `data.stroke`.

## Path effects

A **path effect** is a leaf mark whose `dependsOn` names its **sources**, whose `data.pathEffect` says what to
make of them, and whose path and pose are both derived: the path to paint and pick, and the pose as that path's
bounds.

```ts
function pathEffectNode<TLayer extends string>(
  effect: PathEffect,
  sources: readonly NodeId[],
  layer: TLayer,
  derivations: PathEffectDerivations,
): { kind: 'mark'; layer; pose: Rect; data: { pathEffect }; dependsOn; derivePath; derivePose };
```

The spec's pose is `{ x: 0, y: 0, width: 0, height: 0 }`, which the node keeps only while it paints nothing.

| `PathEffect` kind | Type | Sources | What it paints |
|---|---|---|---|
| `'tween'` | `TweenEffect` | `[from, to]` or `[from, to, spine]` | Steps between two shapes, along the spine when there is one. |
| `'bendAlong'` | `BendAlongEffect` | `[shape, spine]` | The shape bent along the spine. |
| `'repeatAlong'` | `RepeatAlongEffect` | `[shape, path]` | Copies of the shape along the path. |
| `'textAlong'` | `TextAlongEffect` | `[text, path]` | The text's first line, cluster by cluster, along the path. Any other shape is one item. |
| `'roughen'` | `RoughenEffect` | `[shape]` | The outline with every point moved at random. |
| `'zigzag'` | `ZigzagEffect` | `[shape]` | The outline pushed alternately to either side. |
| `'puckerBloat'` | `PuckerBloatEffect` | `[shape]` | Anchors pulled toward the middle and handles pushed away, or the reverse. |

Each kind takes its geometry's options from `@weasel-js/geom` (for instance `bendAlongPath`'s) and every option
`PathEffectOptions` lists; the options themselves are §6.9's. `TweenEffect` adds `steps`, `spaceBy` (`'count'`
by default, or `'distance'`), `distance`, `rotate` (default `true`), and `orient` (default `false`); more than
4096 steps draws 4096. Each part keeps its source's fill and stroke; a tween's steps blend them.

| `PathEffectOptions` | Default | Meaning |
|---|---|---|
| `hideSources` | `false` | The sources are hidden while the effect shows them. |
| `foundHidden` | all hidden by the effect | With `hideSources`, the positions of the sources that were hidden already when it was made. It leaves those hidden when it goes and takes none of them with it. |

- **A missing source draws nothing.** The effect paints nothing, and its pose falls back, when a source it needs
  is gone, a tween's named spine included, or its kind is one the build does not know.
- **`pathEffectOf(node)`** answers the node's effect, or `null`. A kind saved under an earlier name reads as its
  new one (`'blend'` as `'tween'`), and the next edit writes the new name.
- `PATH_EFFECT_KINDS` lists every kind in menu order; `isPathEffectKind(kind)` tests a string.
- `pathEffectParts(node, deps)` answers the parts an effect node paints, or `null`. `textAlongParts(effect,
  items, path)` lays `EffectItem`s along a path, `[]` when there is nothing to lay.

### Derivations and registration

| Name | What it is |
|---|---|
| `createPathEffectDerivations(read)` | A `PathEffectDerivations` pair, `{ derivePath, derivePose }`, reading each source through `read`. |
| `EffectSourceReader` | `(dep) => EffectSource | null`: a dependency's outline where drawn (`world`), the unturned outline and its turn (`framed`), its resolved `fill` and `stroke`, and the `items` it lays along a path. `null` for no outline. |
| `readEffectSource` | The kit's reader, through the painter registry. |
| `PATH_EFFECT_DERIVATIONS` | The kit's pair, made from `readEffectSource`: one for every scene, so a saved node finds it by key. |
| `PATH_EFFECT` | `'kit:pathEffect'`, the key both derivations go by. |
| `withPathEffectsRegistry(registry = {})` | `registry` with the kit's pair under `PATH_EFFECT`, for `createScene` or `loadScene`. |
| `registeredPathEffects(registry)` | The pair a registry holds under `PATH_EFFECT`, or `null`. |

- **A scene must register them to hold a path effect.** Unlike the kit's envelope and boolean entries, they are
  not in every scene's registry: without them the actions that make one are disabled, and a saved one does not
  load.
- **One result serves both derivations.** The pair keeps one result per node, checked against the node's `data`
  and each source's node, `data`, pose (by value), path, and inherited paint, so the effect is worked out once a
  frame.

### Hidden sources

| Name | Answers |
|---|---|
| `sourcesHiddenBy(scene, id)` | The sources effect `id` holds hidden: with `hideSources`, every source but those in `foundHidden`. |
| `hiddenSourcesTakenWith(scene, ids, keep?)` | The hidden sources a removal of `ids` takes with it: those nothing staying still derives from, and not shown again since or named in `keep`. Transitive. |
| `effectSourceFor(scene, id, role)` | For an effect with `hideSources`, the source an edit of `role` goes to: `'items'`, its first source where that source's painter lays it out as items; `'path'`, the path it lays along (a tween's spine). `null` otherwise. |
| `effectsShowing(scene, source, role)` | Every effect that `effectSourceFor` sends a `role` edit of `source` to, in render order. |
| `useEffectSourcesLayer(scene)` | A render layer drawing, under each selected effect, the outlines of the sources it hides, faintly. |

## Saving a derivation

A derivation is a live function, so a save and a history op carry its key in the scene's registry instead.
`scene.registry` is the registry a scene resolves against: the consumer's `SceneRegistry` entries over the
kit's, which hold `UNION_OF_CHILDREN` under `derivePose` and `BOOLEAN_OF_CHILDREN` under `derivePath`.

| Node field | `SceneRegistry` table | Key in a saved node | Key in an op payload |
|---|---|---|---|
| `derivePose` | `derivePose` | `derivePoseKey` | `derivePoseKey` |
| `derivePath` | `derivePath` | `derivePathKey` | `derivePathKey` |

`dependsOn` is saved as it stands. The other keyed fields, `clipFromPose`, `copiesFromPose`, and `layout`, ride
the same table ([§3.8](08-what-a-container-does-for-its-children.md),
[§3.9](09-layout.md)).

| When a key is missing | What happens |
|---|---|
| `toJSON` on a node whose function is not registered | Throws: "no matching registry key". |
| Loading a snapshot naming a key the registry lacks | Throws `SnapshotKeyError`, unless `unknownKeys` is `'skip'` ([§3.19](19-saving-and-loading.md)). |
| Replaying or undoing a history op naming one | Warns, and restores the node without its derived pose or path. Its `dependsOn` stays, and it draws as authored. |

## Read from

`packages/core/src/core/scene/`: `nodeTypes.ts`, `nodeFnTypes.ts`, `types.ts`, `sceneRegistry.ts`,
`dependents.ts`, `effectivePose.ts`, `derivedPath.ts`, `depMemo.ts`, `depFrame.ts`, `nodeMemo.ts`,
`outsideReads.ts`, `fontReads.ts`, `nodeStore.ts`, `fieldEdits.ts`, `kitOps.ts`, `kitRegistry.ts`,
`unionOfChildren.ts`, `booleanGroup.ts`, `booleanOfChildren.ts`, `derivedParts.ts`, `nodeFnFields.ts`,
`serialization.ts`, `snapshotShape.ts`, and `pathEffects/` (`index.ts`, `derive.ts`, `effects.ts`, `source.ts`,
`tween.ts`, `textAlong.ts`, `foundHidden.ts`); `packages/core/src/core/ops/setDependsOn.ts`;
`packages/core/src/core/pages/pagePlacement.ts`; `packages/core/src/interactions/actions/transforms/followerMoves.ts`;
`packages/core/src/canvas/nodeDraw/derivedPath.ts`; `packages/core/src/canvas/nodeShapes/derivedPainter.ts`;
`packages/core/src/domains/pathEffects/` (`index.ts`, `readSource.ts`, `hiddenSources.ts`, `effectSources.ts`,
`useEffectSourcesLayer.ts`); `packages/core/src/barrel/*.ts`, `packages/core/src/import-shims/engine.ts`, and
`packages/core/src/import-shims/ops.ts` for the exports; the tests `derivedPose.test.ts`, `derivedPath.test.ts`,
`depMemo.test.ts`, `dependents.test.ts`, `derivedDep.test.ts`, and `scene.derived.test.ts`; and
`packages/diagram/src/edge.ts` and `label.ts` for what a connector and a label are (2026-12-12).

Not yet covered here, and still to be read from the source: the `textAlong` options and its bands
(`textAlongBands.ts`), the tween's stations and rotation (`tween.ts`), how the painters outline a dependency
for a boolean (`setDepOutlineReader`, `setDepClipReader`), and the follower rule as `placeOnPages.ts` applies it
when content is placed.
