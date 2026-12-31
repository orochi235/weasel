# 11. Saving and loading

Every chapter so far has started Stoat from the same three boxes and thrown the user's work away on a reload. This one
lets Stoat keep it. A new File menu has "Save", which writes the document to a file, and "Open", which reads one back,
and each is a toolbar button as well. A "Grid" select on the toolbar sets the grid's spacing. A reopened file comes back
with that spacing and with its undo history, so the edits made before saving can still be undone:

```weasel-embed
chapter: 11
width: 832
height: 560
```

The two new commands, in `commands.ts`:

```ts
--8<-- "stoat/src/steps/11-save/commands.ts:define-action"
```

Saving and opening live in a module of their own, `file.ts`. The sections below take its calls in turn:

```ts
--8<-- "stoat/src/steps/11-save/file.ts"
```

`openFromFile` answers a line that says how it went, and Stoat shows it at the end of the toolbar.

## Snapshots

A scene is plain data, as Chapter 2 said, so saving one means writing that data out. `scene.toJSON()` answers a
**snapshot**: a plain value holding the scene's layers, its nodes, and its document values, which the next
section covers. It is a copy, so later edits to the scene leave it as it was.

There are two ways back from a snapshot:

| Call | What it does | When |
|---|---|---|
| `loadScene(json, options?)` | Builds a new scene from the snapshot, with an empty history. | Code that has no scene yet: a script, a test, a document opened in a new window. |
| `scene.loadState(json)` | Replaces this scene's nodes, layers, and document values in place. | A scene other things already hold. |

Stoat uses `loadState`. The canvas, the selection, and the "Add box" action hold Stoat's scene, and a new scene
would leave them all pointing at the old one. A load in place keeps the object and changes what is in it, and
the canvas repaints as it does after any edit.

`loadState` is all or nothing. It checks the whole snapshot and builds it once as a dry run before touching the
scene, so a malformed file throws and leaves the document as it was. A load also resets what belonged to the old
document: the history is emptied, every preview is dropped, and selected ids the snapshot does not hold leave the
selection. It refuses to run inside another edit, such as a `batch` or an undo, and while a journal is open.

The snapshot's shape, a `SerializedScene`, has four fields:

| Field | What it holds |
|---|---|
| `version` | `3`: the snapshot format, which stores a child's pose in its parent's frame. |
| `systemLayers` | Every layer, in order. The name is older than user layers and is kept so existing files parse. |
| `nodes` | Every node, parents before their children, each with its `id`, `kind`, `layer`, `pose`, and `data`. A field such as `parent` or `locked` appears only when it says something. |
| `doc` | The document values, when there are any. |

A node's `data` is whatever the app put there, and the load does not check it. Everything else is checked
before anything is built, and a snapshot that fails throws a `SnapshotShapeError` naming the layer or node at
fault.

A snapshot is in-memory data, and it may hold things JSON cannot: a path's coordinates are a typed array, and a
number can be `NaN` or `Infinity`. The **snapshot codec** turns those into tagged JSON and back.
`stringifySnapshot(value)` writes text, and `parseSnapshot(text)` reads it. Neither load decodes, so JSON that has
been parsed but may hold tagged values goes through `decodeSnapshot` first. Stoat holds no typed arrays yet, but the
functions it saves and opens with, under "History with the document" below, encode and decode anyway.

## Document values

A grid spacing belongs to the document: someone who opens the file should see the grid it was drawn on. It is
not a node, though. A scene holds such settings as **document values**: named JSON values beside the tree,
saved in its snapshot under `doc`.

`scene.doc` reads and writes them. `get(key)` answers a value, `set(key, value)` writes one, and `keys()` lists
them. A `set` is an edit like any other: it is one undo step, joins an enclosing `batch`, and notifies the
scene's subscribers. Setting `undefined` removes the key, and a value equal to the one held records nothing.
Keys carry their owner's prefix, as dep names and action ids do, so Stoat's is `stoat:grid`:

```tsx
--8<-- "stoat/src/steps/11-save/Stoat.tsx:grid-key"
```

A scene starts with the values `useScene`'s `doc` option gives it, outside history:

```tsx
--8<-- "stoat/src/steps/11-save/Stoat.tsx:doc-grid"
```

Stoat reads the value on each render and builds the grid layer again when it changes. It writes a new one inside a
batch, so the history list names the entry "Grid":

```tsx
--8<-- "stoat/src/steps/11-save/Stoat.tsx:grid-spacing"
```

The control is the kit's `Select`, named by the `Field` around it. After it comes the readout for the line
`openFromFile` answers:

```tsx
--8<-- "stoat/src/steps/11-save/Stoat.tsx:grid-select"
```

Values are JSON, written into the snapshot as they are, so a function or a class instance does not survive a
save. Once set, a value is the scene's: a development build freezes it, and a change is made by setting a new
one. The [document values](reference/03-the-scene/11-document-values.md) page lists the keys the kit's own
packages use.

The paint color from Chapter 10 is not a document value. It is what the user is about to paint with, not
something the document holds, so it stays React state and does not travel with the file.

## What is not saved

A snapshot holds the document and nothing about how someone is looking at it or working on it:

| State | Where it goes instead |
|---|---|
| The selection | Nowhere on its own. Each history entry records the selection around its edit, so undo puts it back. |
| Previews, the overrides a drag draws through (Chapter 14) | Never saved. `loadState` clears them. |
| The view and scroll offsets | Nowhere. The canvas holds the view, and nothing records scroll. |
| The undo history | Saved beside the snapshot, under "History with the document" below. |
| Scene settings: `historyLimit`, `registry`, `composition`, and the rest | In the app's code. Pass them again to `loadScene`. |

Chapter 38 separates what a document holds from what one editing session holds, and says who owns each.

## Functions do not serialize

A few node fields hold functions: a group that sizes itself to its members, a node that derives its path from
others, a container that lays out its children. JSON has no way to write a function, so each one is saved as a
string key into the scene's **registry**, a table of functions by key that the app passes as the `registry` option of
`useScene`, `createScene`, or `loadScene`. `toJSON` writes a function's key, and the load looks the key up and puts
the function back.

A scene's registry always includes the kit's own entries, such as `kit:unionOfChildren` for a group that tracks
its members' bounds, so a document using only those loads anywhere. `toJSON` throws on a function the registry
has no key for, and a load throws a `SnapshotKeyError` on a key it cannot find, unless it is told
`unknownKeys: 'skip'`. Stoat's nodes hold no functions yet; Chapter 23 gives them some.

## History with the document

A history is a list of changes, and a change only makes sense against the state it was made from. Restoring
the stacks of one document onto another would undo writes into nodes that are not there. So a saved history is
**paired** with the scene it was saved beside, and restores only onto a scene in that exact state.

The **document envelope** holds both as one JSON value. `encodeSceneDocument(scene)` answers it:

| Field | What it holds |
|---|---|
| `format` | `'weasel/scene-document'`. |
| `version` | `1`: the envelope's own version. |
| `scene` | The snapshot, encoded by the codec. |
| `history` | The history, encoded, with a **fingerprint** of the snapshot: a hash and length of the encoded content with object members sorted. |

`decodeSceneDocument(value)` checks an envelope and answers the snapshot, decoded and ready to load, beside the
history still encoded. `restorePairedHistory(scene, history)` compares the fingerprint with the scene's current
state and restores only on a match. It answers one of four statuses:

| `status` | Meaning |
|---|---|
| `'restored'` | The history is back. |
| `'unpaired'` | The file has no paired history. |
| `'mismatched'` | The scene's state is not the one the history was saved beside. |
| `'stale'` | The history was recorded in a form this build does not replay. |

Anything but `'restored'` leaves the history as it was, which after a load is empty. So the order is fixed: load the
snapshot, change the loaded data if the app needs to ("Versions", below), then restore. A change that altered the
content makes the history `'mismatched'`, which is right: its entries would write the old content back. Saving has a
rule of its own: call `encodeSceneDocument` outside any `batch`, because an open batch's writes are not in the
history yet.

### How an entry comes back

An entry holds the scene's own writes, as Chapter 7 said, however the edit was made. The scene saves each of them by
the `name` and `args` Chapter 6 introduced, with `scene.serializeHistory()`, and rebuilds them with
`scene.restoreHistory(snapshot)`. The two envelope functions call these for you.

The scene knows how to rebuild its own ops. An op handed to `applyBatch` that wrote no scene state, such as a change
of selection, is rebuilt by an **op factory** instead: a function registered under the op's name that makes it again
from its `args`. The kit's factories are built in, and `registerOpFactory(name, build)` adds an app's. A rebuilt op of
this kind has no call site to hand it an adapter, so the scene takes one through `setHistoryAdapter(fn)`, which Stoat
sets once:

```tsx
--8<-- "stoat/src/steps/11-save/Stoat.tsx:history-adapter"
```

A restore is strict by default. An op nothing can rebuild throws a `HistoryRestoreError` and leaves the history as
it was. The document has loaded by then, so Stoat's `openFromFile` keeps it and reports that it opened without its
history. `restorePairedHistory(scene, history, { recovery: 'best-effort' })` restores the rest, with each op it
cannot rebuild left as a step that changes nothing. The
[history on a scene](reference/03-the-scene/13-history-on-a-scene.md#saving-history) page has the rest of the
rules.

## Versions

A file outlives the code that wrote it, so three things in it carry a version, each checked on its own: the
envelope's `version`, the snapshot's `version`, and the history's form. Each changes only when its own shape
does.

The kit migrates its own older snapshots as it loads them. Versions 1 and 2 stored every pose in world
coordinates; a load makes each one local to its parent's frame, and `toJSON` always writes version 3.

An app's own data is the app's to migrate. A **node upgrade** is a function from a saved node to a saved node,
`(node: SavedNode) => SavedNode`, kept in the registry's `upgrades` under a key. A load checks the snapshot's shape,
runs every upgrade on every saved node, and checks the result again before building anything. An upgrade returns a
new node and never changes the one it is handed. It runs on every load, so it returns a node already in the current
shape as it is. Stoat has nothing to migrate yet and registers none.

## Where bytes go

The envelope is JSON, and what happens to its text is the app's choice. `@weasel-js/storage` has two functions for
files, which Stoat's `file.ts` uses:

- `downloadBlob(blob, filename)` offers a `Blob` as a browser download, replacing each character a file system
  would refuse with `-`.
- `pickFile(accept)` opens the browser's file picker and resolves with the chosen `File`, or `null` when the
  user cancels. It needs a user gesture: called from anything but a click or a key, it resolves `null` at once.

A file takes time to read, and the user may pick another meanwhile. `openFromFile` checks after the read that its
file is still the last one chosen, and gives way when it is not.

The same package keeps values without a file: adapters for `localStorage`, IndexedDB, and the URL, behind one
interface, and a record cache that writes behind as values change. That is how an editor autosaves, and the
editor frame does it for Stoat in Chapter 32. The [storage](reference/02-foundations/06-storage.md) page
covers both.

## Static scenes

A snapshot is also a fine way to write a scene by hand. A `*.scene.json` file holds one, imported as data and
loaded with `loadScene`. The site's demos keep theirs in `apps/site/demos/data/`, and a test fixture can do the
same. Write such a file at version 3, so a child's pose is read in its parent's frame. A file of plain JSON
numbers needs no decoding.

`<SceneCanvas scene={json}>` also takes a snapshot in place of a scene, and builds a scene from it once. It passes
no registry, so a file it reads may name only the kit's function keys. The
[saving and loading](reference/03-the-scene/19-saving-and-loading.md#static-scenes) page has the rest, and the full
shape of every field above.

## Testing the step

```tsx
--8<-- "stoat/src/steps/11-save/Stoat.browser.test.tsx"
```

A test cannot click through a browser's download or file picker, so it replaces `downloadBlob` and `pickFile` with
stand-ins that keep the saved file and hand it back. One test paints Start, saves, and undoes the paint. Opening the
file brings the paint back, and one "Undo" takes it away again, which only a restored history can do, since loading
empties the history. Another saves at one grid spacing, changes it, and opens the file to find the saved spacing.
