# 11. Saving and loading

Every chapter so far has started Stoat from the same three boxes. This one lets it keep what the user made. Stoat
gains a File menu: "Save" writes the document to a file and "Open" reads one back, each a toolbar button as
well, and a "Grid" select on the toolbar sets the grid's spacing. A reopened file comes back with its undo
history, so the edits made before saving can still be undone, and with the grid spacing it was saved with:

```weasel-embed
chapter: 11
width: 832
height: 560
```

The two new commands, in `commands.ts`:

```ts
--8<-- "stoat/src/steps/11-save/commands.ts:define-action"
```

The File menu lists them, and the toolbar draws them as glyphs in a group of their own. The select and the
status follow the toolbar's other controls, in `Stoat.tsx`:

```tsx
--8<-- "stoat/src/steps/11-save/Stoat.tsx:grid-select"
```

The select is the kit's `Select`, named by the `Field` around it, and `width="fit"` keeps it as wide as its widest
option. The status is a `Bar.Readout`, which never wraps.

Saving and opening live in a module of their own, `file.ts`:

```ts
--8<-- "stoat/src/steps/11-save/file.ts"
```

The rest is Chapter 10's app.

## Snapshots

A scene is plain data, Chapter 2 said, and saving it means writing that data out. `scene.toJSON()` answers a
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
scene, so a malformed file throws and leaves the document as it was. It also refuses to run inside another edit,
such as a `batch` or an undo, and while a journal is open. Once it has loaded, it has reset what belonged to the
old document: the history is empty, every preview is gone, and selected ids the snapshot does not hold leave the
selection.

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
number can be `NaN` or `Infinity`. The **snapshot codec** turns those into tagged JSON and back:
`stringifySnapshot(value)` writes text, and `parseSnapshot(text)` reads it. Neither load decodes, so a file
holding tagged values goes through `decodeSnapshot` first. Stoat holds no typed arrays yet, but it saves through
a function that encodes anyway, the envelope this chapter comes to under "History with the document".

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

The grid layer reads the value on each render and is rebuilt when it changes. The select writes it inside a
batch, so the history list names the entry "Grid":

```tsx
--8<-- "stoat/src/steps/11-save/Stoat.tsx:grid-spacing"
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
| The selection | Not in the snapshot. Each history entry records the selection around its edit, so undo puts it back. |
| Previews, the overrides a drag draws through (Chapter 14) | Never saved. `loadState` clears them. |
| The view and scroll offsets | The canvas holds the view, and nothing records scroll. |
| The undo history | Saved beside the snapshot, under "History with the document" below. |
| Scene settings: `historyLimit`, `registry`, `composition`, and the rest | Not in the snapshot. Pass them again to `loadScene`. |

Chapter 38 separates what a document holds from what one editing session holds, and says who owns each.

## Functions do not serialize

A few node fields hold functions: a group that sizes itself to its members, a node that derives its path from
others, a container that lays out its children. JSON has no way to write a function, so each one is saved as a
string key into the scene's **registry**, a table of functions by key that the app passes as
`createScene({ registry })` or `loadScene(json, { registry })`. `toJSON` writes a function's key, and the load
looks the key up and puts the function back.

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

Anything but `'restored'` leaves the history as it was, empty after a load. So the order is fixed: load the
snapshot, change the loaded data if the app needs to (the next section), then restore. A change that altered
the content leaves a `'mismatched'` history, which is right: its entries would write the old content back.
Neither `encodeSceneDocument` nor the scene's own `serializeHistory` is called inside a `batch`, whose writes
are not recorded yet.

### How an entry comes back

Chapter 7 said an entry holds the scene's own writes, the ops the scene records for an edit however it was made.
`scene.serializeHistory()` saves each op by the `name` and `args` Chapter 6 introduced, and
`scene.restoreHistory(snapshot)` rebuilds each one from them. That is what `restorePairedHistory` calls on a
match. The saved form is the history engine's own `SerializedHistory` from `@weasel-js/history`, marked with the
form the scene records in.

The scene rebuilds its own ops itself. An op handed to `applyBatch` that wrote no scene state, such as a change
of selection, is rebuilt by an **op factory**: a function registered under the op's name that makes it again
from its `args`. Factories live in an op registry: the kit's are built in, and `registerOpFactory(name, build)`
adds an app's. A rebuilt op of this kind has no call site to hand it an adapter, so the scene asks for one with
`setHistoryAdapter(fn)`, which Stoat sets once:

```tsx
--8<-- "stoat/src/steps/11-save/Stoat.tsx:history-adapter"
```

A restore is strict by default. An op nothing can rebuild throws a `HistoryRestoreError` and leaves the history
as it was, and Stoat's `openFromFile` reports that as a failed open. `restorePairedHistory(scene, history,
{ recovery: 'best-effort' })` restores the rest, with each op it cannot rebuild left as a step that changes
nothing. The [history on a scene](reference/03-the-scene/13-history-on-a-scene.md#saving-history) page has the
rest of the rules.

## Versions

A file outlives the code that wrote it, so three things in it carry a version, each checked on its own: the
envelope's `version`, the snapshot's `version`, and the history's form. Each changes only when its own shape
does.

The kit migrates its own older snapshots as it loads them. Versions 1 and 2 stored every pose in world
coordinates; a load makes each one local to its parent's frame, and `toJSON` always writes version 3.

An app's own data is the app's to migrate. A **node upgrade** is a function from a saved node to a saved node,
`(node: SavedNode) => SavedNode`, kept in the registry's `upgrades` under a key. A load runs every upgrade on
every saved node before building it, after the shape check, and checks the result again. An upgrade returns a
new node and never changes the one it is handed, and it returns a node already in the current shape as it is,
since it runs on every load. Stoat renames nothing yet, so it registers none.

## Where bytes go

A scene answers JSON; what happens to the text is the app's choice. `@weasel-js/storage` has two functions for
files, which Stoat's `file.ts` uses:

- `downloadBlob(blob, filename)` offers a `Blob` as a browser download, replacing each character a file system
  would refuse with `-`.
- `pickFile(accept)` opens the browser's file picker and resolves with the chosen `File`, or `null` when the
  user cancels. It needs a user gesture: called from anything but a click or a key, it resolves `null` at once.

The same package keeps values without a file: adapters for `localStorage`, IndexedDB, and the URL, behind one
interface, and a record cache that writes behind as values change. That is how an editor autosaves, and the
editor frame does it for Stoat in Chapter 32. The [storage](reference/02-foundations/06-storage.md) page
covers both.

## Static scenes

A snapshot is also a fine way to write a scene by hand. A `*.scene.json` file holds one, imported as data and
loaded with `loadScene`; the site's demos keep theirs in `apps/site/demos/data/`, and a test fixture can do the
same. Write such a file at version 3, so a child's pose is read in its parent's frame. A file of plain JSON
numbers needs no decoding.

`<SceneCanvas scene={json}>` also takes a snapshot in place of a scene, and builds a scene from it once. It passes
no registry, so a file it reads may name only the kit's function keys. The
[saving and loading](reference/03-the-scene/19-saving-and-loading.md#static-scenes) page has the rest, and the full
shape of every field above.

## The example

This step is Chapter 10's app with a File menu. `saveToFile` encodes the scene and its history as an envelope and
offers it as `stoat.json`. `openFromFile` asks for a file, decodes it, loads its scene into Stoat's scene in
place, and restores its history, then answers a line for the status at the end of the toolbar: "Opened boxes.json,
history restored", or why it could not open. When a second file is chosen while the first is still being read, only the
second one loads. Start's color slider is Chapter 10's, which shows the color being tried as an override, so a file
saved mid-drag holds the stored fill and a history that explains it. The grid's spacing is the document value `stoat:grid`, starting at
20, which the "Grid" select sets to 10, 20, or 50 as one undo step. Stoat also hands the scene an adapter for the
restored ops that need one.

## Testing the step

```tsx
--8<-- "stoat/src/steps/11-save/Stoat.browser.test.tsx"
```

A test cannot click through a browser's download or file picker, so it replaces `downloadBlob` and `pickFile` with
stand-ins that keep the saved file and hand it back. The first test paints Start, saves, and undoes the paint;
opening the file brings the paint back, and one "Undo" takes it away again, which only a restored history can do,
since loading empties the history. The second saves at one grid spacing, changes it, and opens the file to find the
saved spacing. The kit's select is a button named for its value and its label, and its list opens in a layer over
the page, so the test looks for the options in the document's body. The third narrows the window and finds the panels
still in it and the whole page on the canvas beside them. They run in a real browser because jsdom has no
WebGL, and `expect.poll` waits for the frame that paints after each change, and for the open, which finishes after
the click.
