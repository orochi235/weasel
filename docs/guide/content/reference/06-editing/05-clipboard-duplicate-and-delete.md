---
packages: [editing, core]
---

# 6.5 Clipboard, duplicate, and delete

The **clipboard** copies selected nodes, cuts them, and pastes copies back, within one canvas or between kit
canvases in different tabs. **Duplicate** copies the selection in place, offset by a few units. **Delete** removes
the selection with everything its removal takes.

The work is split across two packages:

| Import | Carries | React |
|---|---|---|
| `@weasel-js/editing` | The actions (`clipboardCopyAction`, `clipboardCutAction`, `createClipboardCutAction`, `clipboardPasteAction`, `clipboardPasteCopiedAction`, `duplicateAction`, `deleteAction`, `createDeleteAction`), the command helpers (`duplicateSelection`, `commitDeleteToScene`, `hiddenSourceDeleteOps`), the clipboard hooks (`useClipboard`, `useClipboardOps`), and the wire format (`WEASEL_CLIPBOARD_MIME`, `buildWeaselClipboardText`, and the rest of [its table](#the-wire-format)). | A required peer (`>=18`). The two hooks call it; the actions and the wire-format functions do not. |
| `@weasel-js/editing/presets` | The `clipboard`, `duplicate`, and `delete` presets. | As above. |
| `@weasel-js/editing/engine` | `ENGINE_STANDARD_ACTIONS`, which holds `duplicateAction` and `deleteAction`. | As above. |
| `@weasel-js/core` | The adapter's clipboard members (`snapshotSelection`, `commitPaste`, `getPasteOffset`) on `sceneToAdapter` and `useSceneAdapter`; the types `ClipboardDep`, `ClipboardSnapshot`, `PasteCtx`, and `PasteOmission`; `DUPLICATE_OFFSET`, `copyOps`, `hiddenSourcesTakenWith`, `reachesLocked`, `withoutPageStructure`, and `rasterToPng`. `@weasel-js/core/engine` carries the types and `withoutPageStructure` too. | A required peer; `useSceneAdapter` is a hook, and the rest need none. |

A copy also reaches the system clipboard, and Cmd/Ctrl+V brings it back as a DOM `paste` event: that arrival,
the `ingest` action, and the weasel-JSON content handler are [§5.20](../05-input/20-content-arriving.md). The JSON
codec a copy is written with is [§3.19](../03-the-scene/19-saving-and-loading.md); the adapter's clipboard slice,
[§3.18](../03-the-scene/18-the-adapter.md#insertadapter); ops and batches,
[§3.12](../03-the-scene/12-changing-a-scene.md); what a removal takes, [§3.3](../03-the-scene/03-the-tree.md#what-a-removal-takes);
derived nodes and the sources a path effect hides, [§3.7](../03-the-scene/07-derived-nodes.md); pages and where a
paste lands on them, [§3.10](../03-the-scene/10-pages.md). "Transform again", which duplicates when nothing else is
recorded, is [§6.2](02-transforming.md#transform-again). Presets are [§5.14](../05-input/14-presets.md); keymaps,
[§5.11](../05-input/11-keymaps.md); parsing and writing SVG, [§9.3](../09-data-in-and-out/03-svg.md); making shapes,
[§6.6](06-making-shapes.md).

## Presets and bindings

| Preset | Includes | Registers |
|---|---|---|
| `clipboard` | `insert` | `clipboardCutAction`, `clipboardCopyAction`, `clipboardPasteAction`, `clipboardPasteCopiedAction` |
| `duplicate` | `selection` | `duplicateAction`, `transformAgainAction` |
| `delete` | `selection` | `deleteAction` |

`edit` includes all three, and `draw` includes `edit`. `KIT_STANDARD_ACTIONS`, which `useStandardActions`
registers by default, carries every action above. `ENGINE_STANDARD_ACTIONS`, the set a host of another dimension
registers, carries duplicate and delete and none of the clipboard actions.

| Action (`id`) | Label | Default binding (binding id) | `eligible` capability | `enabled` |
|---|---|---|---|---|
| `clipboard.copy` | `Copy` | Mod+C, `key` (`clipboard.copy.key`) | `scene.edit` or `node.select` | A `clipboard` dep and at least one operand |
| `clipboard.cut` | `Cut` | Mod+X, `key` (`clipboard.cut.key`) | `scene.edit` | A `clipboard` dep, and Delete's `enabled` |
| `clipboard.paste` | `Paste` | none | `scene.edit` | A `clipboard` dep that is not empty |
| `clipboard.pasteEvent` | `Paste copied nodes` | the `paste` gesture with `types: ['text/plain']`, any modifiers (`clipboard.pasteEvent.paste`) | none | Some item the weasel-JSON handler could claim |
| `duplicate` | `Duplicate` | Mod+Shift+D, `key` (`duplicate.key`) | `scene.edit` or `node.select` | At least one operand that is not page structure, and no lock on where a copy would go ([below](#duplicate)) |
| `delete` | `Delete` | Delete or Backspace, `key` (`delete.key`) | `scene.edit` | [Below](#delete) |

Every key binding has `phase: BETWEEN_GESTURES`, so none fires while a gesture is in flight: a Delete pressed
mid-drag does not remove the nodes under the handle. Every action is immediate. The clipboard actions belong to
the action group `clipboard`, and duplicate and delete to `edit`.

- **`clipboard.copy` leaves `text-edit` alone.** That mode allows neither capability, so Cmd/Ctrl+C stays the
  browser's copy of the caret's range.
- **`clipboard.paste` has no key.** Cmd/Ctrl+V arrives as a DOM `paste` event, which the dispatcher routes as the
  `paste` gesture; a key binding here would fire beside it and paste twice. The action is what a Paste button or
  a menu item runs, with an optional `world` param (`Pick<ImmediateParams, 'world'>`) naming where to land.
- **`clipboard.pasteEvent` and `ingest` never run together.** Both bind the `paste` gesture, and `ingest` takes
  everything `clipboard.pasteEvent` would. `useActionSet` holds `clipboard.pasteEvent` back while an `ingest`
  action is registered in the same scope, by any caller. `clipboard.pasteEvent` pastes only nodes a kit canvas
  copied: an image, an SVG file, or a consumer's content handler needs `ingest`
  ([§5.20](../05-input/20-content-arriving.md#the-ingest-action)).
- **Mod+D is not duplicate.** It is `transformAgain`, which duplicates by `DUPLICATE_OFFSET` until some transform
  has been recorded ([§6.2](02-transforming.md#transform-again)).

## The `clipboard` dep

The clipboard actions do nothing on their own: they call the `clipboard` dep. The kit does not source one, since
building it needs an adapter and a reading of the selection that only the app has. An app publishes one with
`useDepSource('clipboard', () => clipboard)` under the canvas; without it, `clipboard.copy`, `clipboard.cut`, and
`clipboard.paste` answer `NotApplicable`.

| `ClipboardDep` member | Does |
|---|---|
| `copy(ids?)` | Copies `ids`, or the selection when none are given. Answers whether anything was copied. |
| `paste(at?)` | Pastes the copy it holds, at the world point `at` when given. |
| `isEmpty()` | Whether there is anything to paste. |

- **Copy reads the dep's selection, not the operands.** `clipboard.copy` calls `copy()` with no ids, so the
  dep's own `getSelection` decides; `operands` only gates `enabled`.
- **Cut copies first and deletes only on `true`.** It reads the operands, drops page structure
  (`withoutPageStructure`), and passes those ids to `copy`. The copy is taken before anything is removed,
  because a snapshot reads live nodes.
- **The in-memory copy and the system clipboard are separate routes.** `clipboard.paste` pastes what the dep
  holds; Cmd/Ctrl+V reads the system clipboard through `ingest` or `clipboard.pasteEvent`. A copy writes both.

## `useClipboard` { .react }

`useClipboard<TItem>(options)` returns a `ClipboardDep` over any document: it holds the last copy in memory,
writes it to the system clipboard, and pastes through the app's own function. `useClipboardOps` is this hook over
an adapter; an app whose own document owns its nodes passes its own functions, or uses `@weasel-js/editor`'s
`useDocClipboard`, which also registers `clipboard.copy` and `clipboard.paste` as commands bound to Cmd/Ctrl+C
and V (a canvas under it leaves out the `clipboard` preset, which registers the same ids).

| `UseClipboardOptions<TItem>` field | Default | Meaning |
|---|---|---|
| `getSelection()` | required | The ids `copy` takes when it is handed none. |
| `copy(ids)` | required | The copyable form of `ids`, or `null` when they cannot be copied. |
| `paste(items, at)` | required | Writes copies of `items` and answers a `PastedItems` (`{ ids, items }`), or `null` when nothing was written. `at.dropPoint` is where the paste was asked to land. |
| `onPaste(ids)` | none | Told the new ids after a paste. |
| `getDropPoint()` | the pointer's world point, as `<SceneCanvas>` publishes it | Where a paste with no point of its own lands. |
| `produceFlavors({ items })` | the kit's JSON under `WEASEL_CLIPBOARD_MIME` and as `text/plain` | The system-clipboard flavors, a `ClipboardFlavors` (MIME to `string | Promise<string>`). `{}` writes nothing there. |
| `jsonReplacer(key, value)` | `snapshotReplacer` | Replacer for the default flavors. Ignored when `produceFlavors` is given. |

- **`copy()` answers `false`** with no ids, or when `copy` answers `null` or an empty list; the held copy is
  then unchanged. On success the copy is held before the system clipboard is written, so a `produceFlavors` that
  throws (logged with `console.error`) or a browser without the async clipboard costs only the system write.
- **`produceFlavors` runs synchronously inside `copy()`**, so it reads the document as it stood at the copy, even
  when Cut's delete follows at once. A flavor may be a promise; the write is still issued inside the copy's user
  gesture.
- **`paste(at?)` lands at `at`, else at `getDropPoint()`**, else wherever the app's `paste` puts a paste with no
  point. It does nothing while empty, or when `paste` answers `null` or no ids.
- **A run of pastes steps on.** The `items` a paste answers become the held copy, so the next paste starts from
  the last one rather than stacking on the first.

### Writing to the system clipboard

The write goes through `navigator.clipboard.write` with one `ClipboardItem`; where either is missing nothing is
written. `text/plain`, `text/html`, and `image/png` are written under their own names, and every other MIME,
the kit's own included, with Chromium's `web ` prefix, without which `ClipboardItem` throws; a
key that already carries the prefix is written as it is.

When a write fails it tries again in steps: without any promised flavor that rejected, then with the well-known
flavors alone, then gives up with a debug warning and the copy stays in memory. A rejected flavor costs only
itself: Chromium writes nothing when one flavor rejects, so the rest are retried rather than lost.

A newer copy anywhere on the page ends an older one still waiting on a promised flavor: the older copy neither
lands nor retries, so the clipboard keeps the newer.

Every flavor's payload is text, so a binary flavor cannot ride `produceFlavors`. `rasterToPng(image)` (core)
encodes a `RasterImage` as a PNG `Blob`, through `OffscreenCanvas` where there is one, else a DOM canvas; it
throws with neither, or with no 2D context.

## `useClipboardOps` { .react }

`useClipboardOps(adapter, options)` is `useClipboard` over an `InsertAdapter`'s `snapshotSelection` and
`commitPaste`, each paste one undoable batch. It answers `UseClipboardOpsReturn`, which is `ClipboardDep`'s
shape. `adapter` is typically `useSceneAdapter(scene, …)`.

| `UseClipboardOpsOptions` field | Default | Meaning |
|---|---|---|
| `getSelection()` | required | As `useClipboard`'s. Returns `NodeId[]`. |
| `onPaste(newIds, omitted)` | none | Told the inserted ids after a paste, and the `PasteOmission`s it left out, an empty list when there were none. |
| `onPasteOmitted(omitted)` | none | Told which copied nodes a paste left out, as `PasteOmission`s ([below](#what-a-paste-leaves-out)). Called for a paste that made nothing, too. |
| `pasteLabel` | `'Paste'` | The history entry's label. |
| `getDropPoint()` | as `useClipboard`'s | Where a paste with no point of its own lands. |
| `produceFlavors(snapshot)` | as `useClipboard`'s | Receives the `ClipboardSnapshot`. |
| `jsonReplacer` | as `useClipboard`'s | |

A paste builds its batch with the shared paste recipe, the same one the weasel-JSON content handler uses, so a
paste from memory and one from the system clipboard are indistinguishable in history:

1. The offset is one more `adapter.getPasteOffset(snapshot)` step (`{ dx: 0, dy: 0 }` without one) than the
   last paste of this copy into the document that made something, through this hook or Cmd+V. The run is held for
   the adapter's `pasteRunOwner` (a scene adapter's is its scene), so every adapter over one scene shares it, and
   it names the copy by its content: its nodes as the kit's wire format writes them, with `jsonReplacer`. A paste with no point after one with a point gets that point plus
   the steps since as its `dropPoint`.
2. `adapter.commitPaste(snapshot, offset, ctx)` makes the nodes, `ctx` carrying `dropPoint` when there is one and
   `onOmit` when someone listens. An adapter with no `commitPaste`, or one that makes nothing, ends the paste.
3. The ops are one `ops.insert` per node made, in order, then one `ops.setSelection` from the current selection
   to the new ids. They go to `dispatchApplyBatch(adapter, ops, pasteLabel)`.
4. The copy is held unchanged for the next paste, and the run of steps advances. Nothing is read back from what
   the paste made, so an adapter over React state that has not flushed the insert pastes the same, and an edit
   to the pasted nodes or a node a paste left out does not change what the next paste makes. A new copy starts
   the run over, for Cmd+V's pastes of it too.

## Copy and paste over a scene

`sceneToAdapter` and `useSceneAdapter` give a scene's adapter all three clipboard members. A
`ClipboardSnapshot` is `{ items: unknown[] }`; for this adapter each item is a node.

| Member | Does |
|---|---|
| `snapshotSelection(ids)` | Captures `ids` and their subtrees as a `ClipboardSnapshot`. Pure. |
| `commitPaste(snapshot, offset, ctx?)` | Mints fresh nodes from it, parents before children, and answers them. Pure: it never touches the scene, and the caller inserts them with ops. |
| `getPasteOffset()` | `{ dx: DUPLICATE_OFFSET, dy: DUPLICATE_OFFSET }`: 12 world units on each axis, every time. The paste recipe sums one step per paste of a copy. |

Two `useSceneAdapter` options steer where a paste lands, and `<SceneCanvas>` passes both: `pasteInto()`, the
container a paste lands in, read at each paste (the canvas passes the `insertInto` dep's), and `canDropInto()`,
the `canDropInto` dep, told of the pasted roots as `arriving`. One it answers `false` for is passed over. One it
refuses with a reason refuses the whole paste: `commitPaste` answers nothing and calls `ctx.onRefuse` with the
`ContainerRefusal` (`{ container, reason }`), and the kit's pastes report it (`reportRefusal`).

### What a copy captures

- **The outermost ids, back to front.** An id inside another copied id comes with its ancestor's subtree, and
  a page or the page run is never copied, whatever named it. Roots are taken in back-to-front order, so copies
  stack as the originals do whatever order the selection was made in.
- **Each subtree depth first, parent before children**, so a paste can insert in array order.
- **Poses in world where the frame stays behind.** Every root's pose is captured in world coordinates, and so is
  any descendant's whose frame-defining container was not copied with it (one under an envelope root, say);
  the rest keep their stored poses.
- **Hidden sources come along.** A hidden node that a copied node derives from cannot be selected, so it is
  captured ahead of the node that reads it, unless it is already inside the copy.
- **Fields are copied one level deep**: `pose`, `data`, `children`, and `dependsOn` are spread, so editing a
  snapshot does not reach the scene. A node's function fields (a container's `clipFromPose`, a node's
  `derivePath`) are carried twice: live, for a paste in the same session, and as the scene's registry keys
  (`clipFromPoseKey`, `derivePathKey`), which survive JSON.

### What a paste makes

- **A malformed snapshot pastes nothing**, with a debug warning naming the fault. It must be a list of saved
  nodes ([§3.19](../03-the-scene/19-saving-and-loading.md#the-shape-check)), no two with one id, each on a layer
  this scene has, each with a pose whose bounds are finite, `children` a list of ids where present, and no
  parent chain a loop.
- **Every node gets a fresh id** from `scene.mintId()`. `children` and `dependsOn` are rewritten to the new ids;
  `dependsOn: 'children'` is kept as it is.
- **Function fields are restored** from this scene's registry by key first, then from the live function the
  item carries; a function that is neither does not survive.
- **Roots** are the items whose parent is `null` or was not copied. They are moved by `offset`, unless
  `ctx.dropPoint` is given: then the cluster's origin, the minimum corner of the roots' bounds, lands on the
  drop point and `offset` is ignored. A root that derives only its path is left out of that corner, unless every
  root is such a one.
- **A node inside a pasted frame rides it** and is not moved again. In a scene whose poses do not compose,
  every node is moved.
- **Where roots land.** With a container from `pasteInto`, under it, taking its layer. Without one, in a scene
  with pages, each root goes on a page and moves with its subtree to reach it ([§3.10](../03-the-scene/10-pages.md#followers-and-the-pasteboard)).
  Otherwise roots keep their layer at the top of the tree. A child on a layer below its pasted parent's rises to
  the parent's, since the scene refuses a child below its parent's layer.

### What a paste leaves out

A paste can leave copied nodes out, and says so through `ctx.onOmit`, once per node, as a `PasteOmission`
(`{ id, reason, missing? }`, `id` being the id the node had when copied):

| `reason` | When |
|---|---|
| `'dependency-not-copied'` | The node derives from the ids in `missing`, which were not copied with it. A copy still naming the originals would follow them rather than the copies beside it. |
| `'derivation-not-registered'` | The node derives from others, and neither `derivePath` nor `derivePose` survived or is registered: it would be a placeholder that paints nothing. |
| `'container-not-pasted'` | Its container was left out. |

Leaving one node out can strand another, so the rules run until nothing more is left out.

## The wire format

A copy reaches another canvas, in this tab or another, as JSON text: `{ "weaselClipboard": 1, "nodes": [...] }`,
`nodes` being the snapshot's items.

| Name | Signature or value | Does |
|---|---|---|
| `WEASEL_CLIPBOARD_MIME` | `'application/x-weasel-clipboard+json'` | The kit's MIME for a copy. |
| `WEASEL_CLIPBOARD_MIME_WEB` | `'web application/x-weasel-clipboard+json'` | The same, as Chromium's async clipboard spells a custom MIME. |
| `buildWeaselClipboardText(items, replacer?)` | `(unknown[], replacer?) => string` | The wire text. `replacer` defaults to `snapshotReplacer`, so typed arrays and non-finite numbers cross. |
| `sniffWeaselClipboardText(text)` | `(string) => boolean` | Whether `text` is wire text: a substring check, then a guarded parse. |
| `parseWeaselClipboardText(text, reviver?)` | `(string, reviver?) => unknown[] | null` | The items, decoded with `decodeSnapshot`; with a `reviver`, the items as that reviver left them, not decoded again. `null` when malformed or not the format; a reviver that throws also answers `null`, logged with `console.error`. |
| `embedWeaselMetadataInSvg(svgText, payloadText)` | `(string, string) => string` | `svgText` with the payload in a `<metadata>` CDATA block as the root's first child. For the kit's own serializer's output only; with no `<svg …>` open tag it answers `svgText` unchanged, with a debug warning. |
| `extractWeaselClipboardFromSvg(svgText)` | `(string) => string | null` | The wire text in the first `<metadata>` block, or `null` when there is none or it is not the format. A text scan, not an XML parse; a payload holding `</metadata>` inside its CDATA survives. |
| `clipboardSnapshotRootIds(items)` | `({ id, parent }[]) => string[]` | The copied roots: items whose `parent` is null or was not copied. Hand these, not every item, to an export, or each descendant is written twice. |

### SVG on the system clipboard

The kit writes no SVG: its default flavors are the JSON alone. An app that wants other programs to read a copy
as SVG writes it from `produceFlavors`. WeaselDraw (`apps/draw/src/Toolbar.tsx`) writes three flavors:

| MIME | Payload |
|---|---|
| `WEASEL_CLIPBOARD_MIME` | `buildWeaselClipboardText(snapshot.items, snapshotReplacer)` |
| `image/svg+xml` | The selection as SVG, exported from `clipboardSnapshotRootIds(snapshot.items)`, with the JSON embedded by `embedWeaselMetadataInSvg`; a promise, since the export waits. |
| `text/plain` | The same SVG. |

`text/plain` carries the SVG because a DOM `paste` event in Chromium exposes only `text/plain`. Pasted back
into a kit canvas, the weasel-JSON handler finds the embedded JSON and pastes the nodes, and the SVG handler
declines that copy's SVG flavor, so it is not pasted twice ([§5.20](../05-input/20-content-arriving.md#the-kits-handlers)).

### Pasting from the system clipboard

The handler path is [§5.20](../05-input/20-content-arriving.md)'s; what it shares with this page:

- **It builds the same batch** as `useClipboardOps`, labeled `'Paste'`, and makes the new nodes the operands.
- **A run of Cmd/Ctrl+V steps on, from the Paste command's pastes too.** It reads and advances the same run
  `useClipboardOps` does, the document's, naming the copy by its nodes, so pasting the same copy again, plain or
  carried in an SVG, through any canvas over the scene, pastes it one `getPasteOffset` further on. A paste
  arrives with no point, so it lands by offset; a drop lands at its point and neither reads nor moves the run, so
  a paste after it steps on from the last paste.
- **`<SceneCanvas ingestion={{ clipboard }}>`** gives the handler its `reviver`, its `onOmitted` and `onPaste`, and
  `enabled: false` to turn it off ([§5.20](../05-input/20-content-arriving.md#on-a-canvas)).

## Duplicate

`duplicateAction` copies each selected node with its subtree, so duplicating a group gives a populated group,
offsets the copies, commits them as one undo entry, and selects them. It requires `scene`, `operands`,
`applyOps`, `poseDescriptor`, and `geometryProjection`. It is `Locked` when a copy would go under a locked parent or onto
a locked layer; a node locked only by its own flag is copied, and its copy is locked.

| Param | Default | Range | Meaning |
|---|---|---|---|
| `dx` | `DUPLICATE_OFFSET` (12) | -500 to 500, step 1 | How far the copies land from the originals across, in world units. |
| `dy` | `DUPLICATE_OFFSET` (12) | the same | How far down. |

A value that is not a finite number reads as the default. The params are declared as a form, so the last
operation panel offers them after a run ([§6.16](16-the-last-operation.md)). After a duplicate
that made copies, the action records `{ kind: 'duplicate', dx, dy, lead }` for the copies, which "transform again"
repeats and into which a following move of exactly those copies folds ([§6.2](02-transforming.md#transform-again)).

`duplicateSelection(deps, dx, dy, label = 'Duplicate')` is the command without the recording: it answers the
copies' ids, or `null` when there was nothing to copy, no `operands` or `scene` dep, or the scene refused the
batch. The ops come from core's `copyOps(scene, ids, place, label, rootParent?)`, whose `place`
answers the `{ pose, data? }` each copy is stored with, and which answers `{ ops, copies }`:

- **Roots as a copy takes them**: outermost, page structure left out, back to front. Each copy goes under its
  original's parent, or under `rootParent` when given, moving onto that parent's layer along with whatever of
  its subtree shared the original's layer.
- **Inserts in pre-order**, parent before children, each copy a shallow spread of its original under a fresh id.
- **Only roots are offset.** The world offset is turned into the root's stored frame, so a copy inside a turned
  container still moves across and down on screen; a child's pose rides its copied parent. Where the frame is
  singular the root's pose is kept.
- **The first selected node leads**, as in a move: where one offset is a different world step for each pose, as under
  a 3D camera, every copy takes that node's.
- **Geometry in `data` moves with the pose** through the `geometryProjection` dep, as a move's does.
- **Dependencies follow the copies, or none.** A copy of a node deriving its pose or path from an id list follows
  the copies when everything in the list was copied with it. When not, it is stored plain, at the pose it showed
  (and, deriving its path, holding that path in `data.path`), offset, and follows nothing; the Alt-drag clone does
  the same.
- **A locked node is copied unlocked**, then locked again by a `setLocked` op at the end of the batch, since the
  scene refuses an insert under a locked node.

## Delete

`createDeleteAction(opts?)` builds the `delete` action; `deleteAction` is it with the default commit.

| `DeleteActionOptions` field | Default | Meaning |
|---|---|---|
| `commit(ids, deps)` | `commitDeleteToScene` | Runs in place of the default. Give `createClipboardCutAction` the same one, so Cut removes what Delete would, the way Delete would. |

- **`enabled`** answers `SelectionRequired` when the operands hold nothing but page structure, and `Locked` when
  the removal would reach a locked node: one selected, one inside a selected group, a dependent the removal
  cascades to, or a hidden source it takes (`reachesLocked`). `run` asks the same, so the two never disagree.
- **`run`** hands the operands to `commit`.

`commitDeleteToScene(ids, deps, label = 'Delete')` removes `ids`, everything their removal takes, and the sources
a path effect among them hid, as one undo entry, then empties the operands. It requires the `operands` and `scene`
deps and does nothing without them. Cut calls it with the label `'Cut'`.

The ops are one `ops.delete` per id, built so a batch never fails halfway:

- **Page structure is skipped**: pages are removed through the page API ([§3.10](../03-the-scene/10-pages.md#page-edits)).
- **Hidden sources are added** after the ids: `hiddenSourcesTakenWith(scene, ids)`, the sources a path effect
  with `hideSources` hid and that nothing staying still reads.
- **An id an earlier op already takes is skipped.** A delete op removes its node's whole removal closure,
  subtree and dependents, so a second op for a node inside it would throw mid-batch with the scene already
  changed. The covered set grows from the ops emitted, through `scene.removalClosure([id])`, in the order the
  ids are given; that is what settles two ids that reach each other.
- **Each op captures its node and its index among its siblings** before anything is removed, so undo puts every
  node back at its own slot, the cascade included ([§3.3](../03-the-scene/03-the-tree.md#what-a-removal-takes)).

`scene.removalClosure(ids)` answers every node a removal of `ids` takes: each id, its subtree, every node deriving
from any of those, and their subtrees in turn. It is a set, not an order to restore in, and an id the scene does
not hold comes back unchanged.

`hiddenSourceDeleteOps(scene, ids, label, keep?)` is the delete ops for just the hidden sources a removal of `ids`
takes, sources in `keep` excepted, for an action that removes `ids` its own way. Append them after that action's
own ops: a delete op finds its slot as it runs.

## Read from

`packages/editing/src/actions/clipboard/action.ts`; `packages/editing/src/clipboard/` (`clipboardOps.ts`,
`useClipboard.ts`, `osClipboard.ts`, `wireFormat.ts`, `materializePaste.ts`, `index.ts`);
`packages/editing/src/ingest/weaselJsonHandler.ts`; `packages/editing/src/actions/edit/duplicate.ts` and
`ingest.ts`; `packages/editing/src/actions/transformAgain/action.ts`; `packages/editing/src/actions/delete/delete.ts`;
`packages/editing/src/actionGroups.ts`; `packages/editing/src/presets/edit.ts`; `packages/editing/src/namedPresets.ts`,
`useStandardActions.ts`, `engineStandardActions.ts`, `engine.ts`, and `index.ts`;
`packages/core/src/canvas/sceneAdapter/sceneClipboard.ts`, `pasteShape.ts`, `rasterToPng.ts`, `sceneAdapter.ts`, and
`deps/ingestion.ts`; `packages/core/src/core/adapters/types.ts`; `packages/core/src/interactions/actions/depTypes/editDeps.ts`,
`engineDeps.ts`, `ingestionDeps.ts`, `actionParamSchema.ts`, `useActionSet.ts`, `duplicateOffset.ts`,
`selectionSubtree.ts`, `defaultCommitAdapter.ts`, and `defaults/` (`copySubtree.ts`, `requiresOperands.ts`,
`lockedReach.ts`); `packages/core/src/core/scene/nodeState/nodeStore.ts` and `types.ts` (`removalClosure`);
`packages/core/src/domains/pathEffects/hiddenSources.ts`; `packages/core/src/import-shims/engine.ts`;
`packages/core/src/barrel/`; `packages/editor/src/useDocClipboard.ts`; `apps/draw/src/Toolbar.tsx` (2026-12-12).

Not yet covered here, and still to be read from the source: `pasteOnPages` in full (how a paste picks each
root's page, and the pasteboard; `packages/core/src/canvas/sceneAdapter/pasteOnPages.ts`); `useDocClipboard`'s command options
(`DocClipboardOptions`, `DOC_CLIPBOARD_ACTIONS`, `DOC_CLIPBOARD_KEYS`); WeaselDraw's SVG export for a copy
(`clipboardSvgOf`); and Alt-drag clone, whose ghost is captured through `snapshotSelection`
([§6.2](02-transforming.md#clone)).
