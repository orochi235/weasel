# 7. History and undo

Chapter 6 made every change to Stoat an entry in the scene's undo history, and a readout counted the entries.
This chapter steps through them. Stoat gains a third row: "Undo" and "Redo" buttons, each disabled when there
is no step to take, and a slider that sets the Start box's color. Under the tree panel, a list shows every
entry in the history; clicking one takes the document to the state right after it. Drag the slider across
several colors and the list gains one entry, not one per color, and one undo takes the whole drag back:

```weasel-embed
chapter: 7
width: 832
height: 480
```

The new row, in `Stoat.tsx`, is a third `Bar`:

```tsx
--8<-- "stoat/src/steps/07-history/Stoat.tsx:bar"
```

The slider is a component of its own, `StartColor`, shown below, and so is the list, `HistoryPanel`. The
slider's edit joins Chapter 6's in `edits.ts`. The rest of the app is Chapter 6's, less its readout, which the
list replaces.

## A history

A **history** is two stacks of entries. The undo stack holds what has been applied, newest on top; the redo
stack holds what undo has taken back. Applying a new edit pushes an entry onto the undo stack and empties the
redo stack, because the states it held are no longer reachable from the present one.

The engine lives in `@weasel-js/history`, the package Chapter 6 took `Op` from, and it works on its own, with
no scene and no React. `createHistory(adapter, options?)` makes one. Its `apply(op, label?)` applies an op
against `adapter` and pushes an entry; `undo()` applies the inverse of the top entry and moves it to the redo
stack; `redo()` moves it back. `canUndo()` and `canRedo()` say whether there is a step to take. The engine
knows nothing about what it changes: the adapter is whatever the ops are written against, and an op such as
`createSwapOp`, which swaps one whole value for another, needs none at all. The package's README has a
complete example.

A scene builds one of these for itself, and every recorded edit lands there. Stoat never calls
`createHistory`. It reaches the scene's history through the scene:

| Scene member | What it does |
|---|---|
| `undo()`, `redo()` | Steps back or forward one entry. Returns `false` when there is none. |
| `canUndo()`, `canRedo()` | Whether there is an entry to step to. |
| `history` | The engine, in the shape `@weasel-js/history` defines. |

`scene.history` is a front for the engine rather than the engine itself. A step taken through it goes through
the scene, so it notifies the scene's subscribers and moves `scene.getVersion()` as `scene.undo()` does. That
is why Stoat's buttons need no code beyond the call: `useScene` re-renders the component after each step, and
`canUndo()` and `canRedo()` are read again on that render.

An undo or redo never needs Chapter 6's `unlocked`. A step restores a state that was legal when it was
recorded, so it reaches a locked node.

## Entries

Each entry carries the label its edit was given, which is why Chapter 6 named each batch for what the user
did. Three members read and move along the entries:

| Scene member | What it does |
|---|---|
| `historyEntries()` | Every entry reachable from the present state, as `{ id, label }`: the applied ones oldest first, then the ones a redo would apply, in the order it would apply them. An entry's `id` is stable. |
| `historyIndex()` | How many entries are applied. `0` is the state before the first. |
| `jumpToHistoryIndex(index)` | Steps until `index` entries are applied, undoing or redoing as many as it takes. The index is clamped to the entries there are. Returns `true` when anything moved. |

So the list is the entries with one row added in front for the state before them all, and row `i` jumps to
index `i`. The kit's `HistoryList` draws that: it takes the rows, the index of the current one, and a function to
call when a row is picked. It marks the current row and dims the rows past it, which are the redo stack. The panel
reads its rows from the scene, so it subscribes to the scene itself, through React's `useSyncExternalStore` with
`scene.subscribe` and `scene.getVersion`: it renders again after every change, whether or not the component that
mounts it does.

```tsx
--8<-- "stoat/src/steps/07-history/HistoryPanel.tsx"
```

Jumping back does not discard anything. The entries after the current one stay in the list until a new edit
is made, which empties the redo stack as any push does.

A history keeps every entry unless it is given a limit. `historyLimit`, a scene option, caps the undo stack,
and Stoat sets it to 20:

```tsx
--8<-- "stoat/src/steps/07-history/Stoat.tsx:history-limit"
```

A push past the limit drops the oldest entry, and the state before that entry can no longer be reached: the
first row of the list is then the oldest state still held, not the one Stoat opened with. A limit of `0`
turns undo off.

## One step for a burst

Some edits come in runs. Each press of an arrow key that nudges a box is a call of its own, and a user who
pressed it six times thinks of one move, not six. **Coalescing** merges a run of edits into the entry on top,
so the run is one step. There are two ways to get it:

| | By a time window | By a batch's key |
|---|---|---|
| Turned on by | The scene option `coalesceWindowMs`. It is `0` by default, which merges nothing. | `scene.batch(label, fn, { coalesceKey })`. |
| Merges when | The new edit's writes carry the same keys as the top entry's, and it lands within the window of the edit before it. The scene keys each write by its kind and the node it addresses. | The top entry was recorded under the same key and nothing has happened since: no other edit, no undo or redo, no seal. |
| Fits | Repeated writes of one kind to one node, such as `setPose` called on every frame of a nudge. | A run of separate calls that the app knows belong together, such as presses of an arrow key. |

Either way the merged entry undoes to the state before the first edit of the run and redoes to the state after
the last. A nudge keyed by the node it moves makes one entry of a run of presses:

```ts
function nudge(scene: StoatScene, id: NodeId, dx: number) {
  const { pose } = scene.get(id)!;
  scene.batch('Nudge', () => scene.setPose(id, { ...pose, x: pose.x + dx }), { coalesceKey: `nudge:${id}` });
}
```

A key alone would merge too much: two runs made one after the other, with nothing in between, would be one
entry. `scene.history.seal()` closes the current run, and the next edit is pushed as a fresh entry, so an app
seals where the user's run ends, such as when the key is let go.

Chapter 6's batches are the other way to make one entry from many writes, and the two answer different
questions. A batch groups writes made at one moment, by one function: "Add box" makes two nodes in one call.
Coalescing groups edits spread over time, each a separate call made as the user's hand moves. A batch never
merges through `coalesceWindowMs`; it merges only through its own `coalesceKey`.

## A drag that writes once

The slider is the kit's `Slider`, which takes a list of thumbs, here one, and a `Field` around it supplies the
label that names it. Every kit control that edits a value continuously reports the same way: `onInput` with each
value while an edit runs, then `onChange` once when it finishes, or `onCancel` in its place when the edit is given
up, as Escape gives up a drag. A drag is one edit, and so is each press of an arrow key.

Coalescing each value of a drag into the history would make one entry of it, but a drag can be canceled, and the
history cannot take back what such a run did. Its first write empties the redo stack, and with the history full it
pushes the oldest entry out. An edit made partway, such as a lock from a second pointer, lands on top of the drag's
entry, and undoing that entry would put back the selection it began with as well.

So the slider writes nothing until the drag ends. `scene.overrides.hold()` returns a hold on the scene's
**overrides**, values a frame paints in place of a node's own without touching the document or its history, and
the slider shows each value of the drag through it. A slider draws its thumb at the value it is given, so the
component keeps the stop the drag is on as `previewing` and gives the thumb that, falling back to the stored color
once the drag ends; the thumb and the text it speaks follow the drag while the document stays put. `onChange` records the color as one "Color" entry with
`setBoxColor`, then drops the preview; `onCancel` only drops it. After "Recolor" gives Start the gradient, the
slider rests at a stop below its first color, which names no color, so a drag back onto that stop drops the
preview and shows the gradient again. Chapter 14 covers overrides in full.

```ts
--8<-- "stoat/src/steps/07-history/edits.ts:box-colors"
```

```tsx
--8<-- "stoat/src/steps/07-history/StartColor.tsx"
```

## Journals

Some editing has steps of its own inside a larger one. While a user edits a box's text, they expect undo to
take back the last few keystrokes; once they are done, the whole edit should be one entry in the document's
history. A **journal** is that: a sub-history opened on a history, with its own undo and redo stacks while it is
open, whose edits apply to the same document.

`history.beginJournal({ label })` opens one. While it is open, every edit the scene records goes to the journal
instead of the scene's stack, and `scene.undo()` and `scene.redo()` step the journal's entries.
`journal.commit()` closes it and lands everything it did in the parent as one entry under its `label`;
`journal.cancel()` undoes all of it and lands nothing. `jumpToHistoryIndex` refuses while a journal is open,
because the journal's edits sit above the top of the stack.

Stoat opens no journal. Modes, which Chapter 29 covers, are where an app usually opens one: a mode that edits
one node opens a journal on entering and commits it on leaving.

## What undo restores

An entry holds the scene's own writes for its edit, the kit ops of Chapter 6, however the edit was made. Undo
restores those writes. It does not call the ops' `invert()` and does not go back to the adapter a batch was
applied against, so an entry undoes the same way whether it came from a mutator, a batch, or a list of ops.

An entry also records the selection around its edit, and undo, redo, and a jump put it back, so the user is
looking at the same things they had selected when they made the edit. Changing the selection is never an
entry of its own. Chapter 8 brings selection into Stoat.

What undo never restores is an `untracked` write from Chapter 6. Undo and redo move between recorded states; the
next recorded edit starts from wherever untracked writes left the scene, and undoing it lands there.

## Observing history

The panel's subscription keeps the list current. A subscriber hears that the scene changed, though, not what happened to the history: an undo and a new edit arrive as the same
notice. `history.observe(listener)` says what. Its listener is called with a `HistoryStep` after each change to
the stacks:

| `kind` | When |
|---|---|
| `'push'` | An entry was added. |
| `'coalesce'` | An edit merged into the entry on top. |
| `'undo'`, `'redo'`, `'goto'` | Entries were stepped across, in the order walked; `'goto'` is a jump. |
| `'prune'`, `'drop'`, `'clear'`, `'restore'` | `prune` evicted old entries, `dropRedo` took the redo stack away, or the stacks were emptied or replaced. |

Each step also names the entries it involved, with their labels and the ops it applied for each. `HistoryPanel`
keeps the latest step's kind and labels under the list: let go of a drag of the slider and it reads
`push: Color`; undo and it reads `undo: Color`. It keeps that report beside the scene that made it, so a panel
handed another scene reads `none` until the new one reports. `observe` returns the function that stops listening,
which the effect hands back to React as its cleanup. The ops a step applied are what a sync layer
forwards to another copy of the scene;
[History on a scene](reference/03-the-scene/13-history-on-a-scene.md#replaying-another-scenes-edits) covers that.

## Keeping history with a document

A history can be saved beside the document it belongs to, so a reopened file can still undo.
`scene.serializeHistory()` stores each entry's ops by the `name` and `args` Chapter 6 introduced, and
`scene.restoreHistory(snapshot)` rebuilds them through **op factories**, functions registered under those names
that make each op again. Chapter 11 saves Stoat with its history.

The engine has more than Stoat uses: branches that keep a redo future a new edit would drop, retention by age,
and the rest of the serialized form. [History](reference/02-foundations/04-history.md) has the engine in full,
and [History on a scene](reference/03-the-scene/13-history-on-a-scene.md) has what a scene adds to it.

## The example

This step is Chapter 6's app with its readout replaced. The new row's "Undo" and "Redo" call `scene.undo()` and
`scene.redo()`, disabled by `canUndo()` and `canRedo()`. The slider steps Start's fill through six colors, each
drag one entry named "Color", recorded when it is let go; after "Recolor" hands Start the gradient, the slider
rests below its first color, at a stop that says the fill is outside the palette. A drag shows its color as an
override, so a canceled one leaves the document and its history as they were. `HistoryPanel`, in a sidebar panel under the tree's, lists the entries with a row for the state before
them, jumps to any of them, and shows the last step `observe` reported. The scene keeps the newest 20 entries.

## Testing the step

```tsx
--8<-- "stoat/src/steps/07-history/Stoat.browser.test.tsx"
```

The tests set the view to 100% and read the canvas back. A drag is a press on the slider's thumb, moves, and a
release, sent as pointer events. A drag across three colors paints Start in the fourth color and adds one entry,
one undo paints it blue again, and the observed step reads `undo: Color`; two drags make two entries. Jumping to
the first row of the list takes back both "Add box" and "Recolor" while keeping them to redo, and jumping to
"Add box" redoes only that one. Twenty-five presses of "Turn group" leave twenty entries. The last two resize
the sidebar and shorten the frame, and check that the panels stay beside the canvas. They run in a real browser
because jsdom has no WebGL, and `expect.poll` waits for the frame that paints after each change.
