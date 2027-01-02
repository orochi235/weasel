---
packages: [core]
---

# 3.15 Overrides

An override is what a frame says about a node without saying it about the document: a pose, an alpha, a path,
or data that drawing and hit-testing read in place of what the node stores. A drag's preview, a running
animation, a skinned rig, and a text edit's draft are all overrides. They live in `scene.overrides`, a
`PoseOverrides` table.

Everything here is exported from the root of `@weasel-js/core`; the readers and `createPoseOverrides` are also
on `@weasel-js/core/engine`. None of it needs React.

Overrides belong to an editing session, not to the document ([§3.17](17-editing-sessions.md)). The pose a
node stores, and how a child's pose composes with its container's, are
[§3.5](05-poses-and-frames.md). Derived poses and paths are
[§3.7](07-derived-nodes.md). The handles whose previews become overrides are
[§5.7](../05-input/07-ongoing-actions.md), and animation targets, which write overrides for a moving
node, are [§8.5](../08-motion/05-animating-a-scene.md). The guide teaches overrides in
[Chapter 14](../../14-drags-and-previews.md) and [Chapter 42](../../42-animating-a-scene.md).

## Document state and shown state

| | Document state | Shown state |
|---|---|---|
| Written by | `setPose`, `update`, ops | `scene.overrides` |
| Recorded in history | Yes | Never |
| In `toJSON` | Yes | Never |
| Bumps `scene.getVersion()` | Yes | No. The table has its own `subscribe` and `getGeneration`. |
| Read by | History, saving, exports, commands | Painting, picking, drawn bounds, and derivations |

`loadState` clears every override, and a node that leaves the scene loses its overrides with it.

## An override

```ts
interface PoseOverride<TPose, TData = unknown> {
  pose?: TPose;
  alpha?: number;
  path?: Path;
  data?(stored: TData): TData;
}
```

| Field | Meaning |
|---|---|
| `pose` | Replaces the node's document pose everywhere the render and hit-test paths read one, including the clip a container derives from its pose. It wins over a `derivePose`. |
| `alpha` | Multiplied into the node's painted alpha, on top of any `alphaFor`. |
| `path` | Replaces the geometry the node paints and is picked by: the path in its data, or the one it derives. |
| `data` | A function from the data the node stores to the data it is shown with. |

- **Give `pose` beside `path`.** The path is in the frame a painter draws in, so the pose beside it is the
  path's bounds with no rotation. Without it the pose's turn is applied to the path again, and the selection
  chrome stays on the old box.
- **`data` is a function so a recorded write shows through.** It runs on what the node stores now, so an edit
  made while it is installed, or that edit's undo, is visible under it. The shown data is kept per stored
  data and per function: replace the function to change what it answers.

## The table

`scene.overrides` is a `PoseOverrides<TPose, TData>`.

| Member | Meaning |
|---|---|
| `set(id, entry)` | Stores `entry` for the node by reference, as its top ply. The caller keeps mutating it. An entry already installed moves to the top. |
| `get(id)` | The node's top ply, by reference. |
| `read(id)` | What the node is drawn and picked with: every ply folded into one, as of the last write or `commit()`. `undefined` for a node nothing overrides. The object is reused per node. |
| `has(id, entry?)` | Whether anything overrides the node; with `entry`, whether that entry is one of its plies. |
| `ids()` | The overridden ids, as a snapshot array. |
| `clear(id, entry?)` | Drops every ply of the node; with `entry`, only that one. |
| `clearAll()` | `clear` of every node. |
| `commit()` | Publishes this frame's in-place mutations: invalidates the painter memo for every overridden node, then notifies subscribers. |
| `subscribe(fn)` | Notified after every write. The canvas repaints from it, with no scene version bump. |
| `getGeneration()` | A counter that rises with every write, for an observer that polls. |
| `proposed()` | The nodes holds show that the scene does not have, such as those a gesture would add. Only what draws the scene reads them. |
| `hold()` | A new claim for a writer that publishes whole frames. See [Holds](#holds). |

The intended shape of a frame: `set` each node once, mutate the entries in place each frame, and `commit()`
once.

- **`commit` is required.** The painter memo keys on the pose by reference, so a mutation without a commit
  paints the previous frame, with no error.
- **A scene's table holds its notice until an edit has landed whole.** A write made inside a scene edit
  notifies after the edit settles, so no subscriber reads the scene half edited.

## Plies

Several writers can override one node. Each entry `set` for a node is a **ply** over the ones set before it,
and `read` folds them bottom to top:

| Field | How plies combine |
|---|---|
| `pose` | The topmost ply giving one. |
| `alpha` | Multiplied through every ply. |
| `path` | The topmost ply giving one, drawn in the box of the `pose` that ply gives beside it. A pose from a ply above carries the path from that box to its own; a path given with no pose is drawn where it is. |
| `data` | Each ply's function runs on what the plies under it show. |

- **Releasing a ply shows what lies under it.** `clear(id, entry)` takes off that writer's ply alone, forgets
  its place, and does nothing when the entry is not installed.
- **A full `clear(id)` keeps each ply's place.** A writer that sets its entry again goes back where it stood,
  whatever order the writers come back in.
- **A writer checks `has(id, entry)` each frame** and sets its entry again when it is gone.
- **A hand-written table honors `entry` on `has` and `clear` too.** A writer releasing its own ply must not
  clear another's.

## Holds

A hold is one writer's claim on some nodes, for a writer that publishes a whole frame at a time: a gesture's
preview, a layout run. It knows which entries are its own, so a drag and a layout run share the table
without clearing each other.

| `PoseHold` member | Meaning |
|---|---|
| `set(poses)` | Publishes this frame's poses, from an iterable of `[id, pose]`. |
| `show(frame)` | `set` for a frame that shows data too: an iterable of `[id, { pose?, data? }]` (`ShownOverride`). |
| `others()` | The poses other writers are publishing: each node's topmost pose that is not this hold's, as a map. |
| `drop()` | Releases every id still held, revealing what other writers lay under it. |

- **A frame is the whole picture, not a delta.** An id the frame leaves out is released, and a field it
  leaves out shows what the plies under it say. Subscribers are notified once per frame.
- **Each id a hold holds is one ply,** installed with the first frame that names it and mutated in place
  after.
- **When the frame is being committed to the document, `drop()` after the write lands.** Dropped first, the
  scene answers with the old pose in between.

### Publishing a gesture's previews

```ts
function publishPreviews<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  dispatcher: Pick<Dispatcher, 'inFlight' | 'subscribe'>,
): () => void;
```

Publishes every in-flight handle's `previewPose`, `previewData`, and `previewAdds` to the scene's overrides
through one hold, each time the dispatcher notifies, and releases them when the handles end. A handle's proposal otherwise
shows only in its preview ghost; published, the scene's other readers see it: a path effect over a path
whose anchors are being dragged, text laid along it, a second view of the same scene.

- It returns the unsubscribe, which also releases what is still published.
- `previewData(id)` returns `{ base, value }` or `undefined` for no proposal. The base is the node data the
  gesture used to build the value. Fields changed from that base are applied over what is currently shown.
  A ghost applies its own proposal even when another view has published competing changes. Data that is
  not a plain object is shown as it is.
- A handle with `previewHidesSource: false` previews a copy, so its poses and data are left out; the nodes it
  would add still show. Removals hide committed targets and omit proposed additions under removed containers.
- On an id another writer already overrides, the preview is a ply over it.
- The dispatcher notifies after a handle's `onEnd`, so a commit has landed before its preview goes.

## Shown data

```ts
function nodeAsShown<TNode extends { id: NodeId; data?: unknown }>(overrides: ShownDataSource, node: TNode): TNode;
```

`nodeAsShown(scene.overrides, node)` is the node with its `data` replaced by what its override's `data`
answers, or the node itself when nothing overrides its data. It is the one read of `PoseOverride.data`:
painting, picking, drawn bounds, and the effective reading of a derivation go through it, and the document
reading, history, and `scene.get` never do.

- It answers the same object while the stored node, its data, and the override's function are unchanged, so
  a memo keyed on the node or its data hits from frame to frame.
- A shown node is marked, and the mark survives a spread, so applying an override to a copy of a shown node
  does nothing.

| Related | Meaning |
|---|---|
| `nodesAsShown(overrides, nodes)` | Each node as it shows; the same array when nothing overrides any node's data. |
| `shownLookup(source)` | `source.get`, answering each node as it shows, for a reader that walks up from a node. |

The writers of `data` are a text edit's drafts and a gesture's `previewData`.

## Promoting to the document

To keep a frame (dropping a drag, baking an animation), write it once through `scene.setPose` and clear the
override. That one write is the step that belongs in undo; nothing published before it was recorded. A hold
clears with `drop()`, after the write.

## Reading the document under overrides

Every pose a reader acts on comes from one of two functions, never from `node.pose`.

| Function | Answers |
|---|---|
| `effectivePose(source, node)` | The pose to draw, pick, and measure the node at: its override's pose, else the pose it derives, else the pose it stores. |
| `documentPose(source, node)` | The pose the document says the node is at: derived when it derives, else stored. No override counts at any link of the dependency chain, so a derived node's document pose holds still while something it derives from is dragged. |
| `documentOf(source)` | `source` read as its document holds it: the same object in every respect but its `overrides`, which are empty. |

`source` is a `PoseSource`, which a `Scene` satisfies.

- **Hand a command or an export `documentOf(scene)`.** Every reader it reaches then reads the document, so
  an expand, a save, or an align does not bake in what a gesture or an open text edit is showing.
  `effectivePose(documentOf(scene), node)` is `documentPose(scene, node)`.
- **A document view refuses writes.** `set`, `clear`, `clearAll`, `commit`, and `hold` on its `overrides`
  throw; `read` answers `undefined` and `has` answers `false`.
- **One view per source,** so memos keyed on it hit. `documentOf` of a view is the view.
- `documentDepOf(source, id)` is a dependency as a derivation is handed it (`derivedDepOf`), at the pose,
  path, and data the document holds, for a reader such as an edit pass.

`createPoseOverrides(getNode, onInvalidate?)` builds a table outside a scene: `getNode` resolves an id to the
node object the painter memo is keyed on, and `onInvalidate` hears each id whose overrides changed.

## Read from

`packages/core/src/core/scene/poseOverrides/poseOverrideTypes.ts`, `poseOverrides.ts`, `posePlies.ts`, `poseHold.ts`,
`documentOf.ts`, `nodeAsShown.ts`, and `effectivePose.ts` (its exported functions and their doc comments) in
the same directory; `packages/core/src/canvas/previews/publishPreviews.ts`; and `packages/core/src/barrel/scene.ts` and
`canvas.ts` for the exports (2026-12-12).

Not yet covered here, and still to be read from the source: how a pose from a ply above carries a path
(`plyStacks.ts`); `withShownData`; `derivedPose` and `derivedDepOf`, which belong to §3.7. The animation
targets that write overrides for a moving node (`scenePoseTarget`) are in [§8.5](../08-motion/05-animating-a-scene.md).
