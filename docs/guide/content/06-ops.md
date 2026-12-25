# 6. Ops

Every change Stoat has made so far went through a method on the scene: `setPose` to move the group,
`setLayerVisible` from the panel's checkboxes. Each of those calls was recorded, so it can be undone, and each
told the canvas to repaint. This chapter says what that recording is. A change to a scene is an **op**, an
invertible mutation, and code can either call the scene's methods, which make the ops for it, or build ops
itself and hand over a list of them as one change.

Stoat gains a second row of buttons. "Add box" puts a new box, with its label, in a row under the others.
"Delete box" removes the newest one. "Recolor" hands each box's fill to the next box in paint order. Each button
makes one labeled change, and a readout at the end of the row counts the scene's undo entries and names the
latest:

```weasel-embed
chapter: 6
width: 832
height: 416
```

The edits live in a module of their own, with the group's two from Chapter 5. Each has a function beside it that
says whether it can be made now:

```ts
--8<-- "stoat/src/steps/06-ops/edits.ts"
```

and `Stoat.tsx` wires them to a second `Bar`, labeled Edit. The readout is the row's last cell, a `Bar.Readout`
around an `output` element, which a screen reader announces when its text changes:

```tsx
--8<-- "stoat/src/steps/06-ops/Stoat.tsx:edit-bar"
```

The rest of `Stoat.tsx` and the painters are Chapter 5's, and so is the tree panel but for how it writes.

## What an op is

An op is a plain object that knows how to make one change and how to take it back. Its type, `Op`, comes from
`@weasel-js/history`, the undo engine, and core re-exports it:

| Member | What it is |
|---|---|
| `apply(adapter)` | Makes the change, through the object it is handed. Returns `false` or `'noop'` when nothing changed. |
| `invert()` | The op that undoes this one. |
| `label` | A name a person reads, such as "Delete box". |
| `coalesceKey` | Lets a quick run of the same edit, such as a drag's many moves, merge into one undo step (Chapter 7). |
| `name`, `args` | A factory name and plain arguments, so a saved history can rebuild the op (Chapter 11). |

An op never holds the scene. `apply` is handed an **adapter**, an object with whatever methods the op calls:
an insert needs `insertNode`, a delete needs `removeNode`, and a data edit needs `setData`. That keeps an op a
value: it can be built in one place, inspected, saved, and applied somewhere else. Chapter 10 covers adapters
in full.

Two rules bind every op. An `apply` either finishes or throws having changed nothing, and a change in which
every op reports that nothing changed leaves no undo entry.

You rarely write an op by hand. `@weasel-js/core/ops` exports a factory for each kind of change the scene
knows, conventionally imported as a namespace:

```ts
--8<-- "stoat/src/steps/06-ops/edits.ts:ops-import"
```

| Factory | Builds the op that |
|---|---|
| `ops.insert({ node, index? })` | Adds `node`, under its `parent` or as a root. Its inverse deletes it. |
| `ops.delete({ node })` | Removes `node` with everything removing it takes. Its inverse puts all of it back where it was. |
| `ops.setPose({ id, from, to })` | Replaces a node's pose. |
| `ops.setData({ id, from, to })` | Replaces a node's `data`. |
| `ops.reorder`, `ops.reparent` | Moves a node among its siblings, or under another parent. |
| `ops.setLayer`, `ops.setHidden`, `ops.setLocked` | Changes a node's layer or one of its flags. |
| `ops.setSelection({ from, to })` | Changes the selection, so undo restores it (Chapter 8). |

A value op carries both sides of the change, `from` and `to`, which is how it inverts. It also checks the node
as it applies: when the node already holds `to`, it reports that nothing changed, and when another write has
replaced `from` in the meantime, it records what the node actually held, so undo goes back to the real state.

`ops.delete` needs no `from`. When it applies, it captures the node's place among its siblings and every node
the removal takes, its subtree and anything that derives from it, and its inverse inserts all of them back in
order. That is why "Delete box" can name only the box: the label goes with it, and comes back with it.

[Changing a scene](reference/03-the-scene/12-changing-a-scene.md#factories) lists every factory with its
arguments, and [History](reference/02-foundations/04-history.md#an-op) has the rest of the `Op` contract.

## The scene's own mutators

The scene's methods that change it, `add`, `update`, `setPose`, `remove`, and the tree and layer edits from
Chapter 5, are its **direct mutators**. Each call is one undo step. Underneath, each records a **kit op**: an op
kind the scene registers for itself under the reserved `kit:` prefix, such as `kit:add` or `kit:setPose`, whose
payload is plain data naming the node and the values before and after.

Ops built with the factories land in the same place. When the scene applies one, every write it makes goes
through a mutator, so what the scene records is the kit ops those writes caused, not the op it was handed. Undo
restores those recorded writes; it does not call your op's `invert()`. The two routes are one mechanism seen
from two ends.

A mutator checks its arguments before it writes. `update` throws on a locked node, and every mutator throws a
`SceneMembershipError` on an id the scene does not hold. Writing what a node already holds records nothing.

So which do you use? Call a mutator when your code holds the scene and is making the change now. Build ops when
the change has to be a value first:

| The change is | Because |
|---|---|
| Made by code that does not own the scene | An action (Chapter 9) builds ops and hands them to whoever commits them. |
| Committed somewhere you choose | A consumer can route every action's ops through its own `applyOps`. |
| Read before it lands | `writtenBy(scene, ops)` answers each node's pose, data, and parent after the ops, without applying them. |
| Kept by name | An op's `name` and `args` rebuild it from a saved history. |

Stoat uses both. "Add box" calls `add` twice: the label's spec needs the box's id, and `add` returns it. "Recolor"
reads every box's fill before it writes any, so it is a list of `ops.setData` built from one read of the scene.
"Delete box" is one `ops.delete`.

## Applying ops

`scene.applyBatch(ops, label, adapter)` applies a list of ops in order as one undo entry named `label`. The adapter
is what the ops write through; `defaultCommitAdapter(scene)`, from `@weasel-js/core`, answers one that writes
through the scene's own mutators, which is what Stoat passes:

```ts
--8<-- "stoat/src/steps/06-ops/edits.ts:recolor"
```

The batch is all or nothing. If any op throws, every write the batch made is taken back, nothing is recorded,
and the throw reaches your code. `applyBatch` returns `false` only when the scene refused the batch outright,
which a container's arrival handler can do (Chapter 23).

The other way to make one entry is around mutator calls:

`scene.batch(label, fn)` runs `fn` and records every edit it makes as one entry named `label`, and returns what
`fn` returns. That is how "Add box" makes two nodes as one step:

```ts
--8<-- "stoat/src/steps/06-ops/edits.ts:add-box"
```

A batch inside another joins it, and only the outermost records. When `fn` throws, every write it made is
reverted and nothing is recorded.

The tree panel needs one too. An Alt-click on a row's checkbox shows that row alone, which changes several rows at
once, and the layer list reports them in one callback. `TreePanel` writes them inside a batch, so the click is one
entry, and one undo puts every row back:

```tsx
--8<-- "stoat/src/steps/06-ops/TreePanel.tsx:write"
```

An entry's label is what an undo menu shows, so name it for what the user did: "Add box", not "insert two
nodes". The readout in Stoat reads the labels back with `scene.historyEntries()` and counts the applied entries
with `scene.historyIndex()`; Chapter 7 does the rest of history.

An op applied without a label still records. The canvas's adapter, which `sceneToAdapter(scene)` answers, has an
`applyOps(ops, label?)`: with a label it is `applyBatch`, and without one it applies each op through a scene
method, which records it as a bare call does, one entry per write. Leaving out the label gives up the grouping,
not the recording; `untracked`, below, is what records nothing.

## What a write sets off

Once a write lands, three things follow from it.

- **Subscribers hear it.** `scene.subscribe(listener)` calls `listener` on every change. A batch notifies once,
  when it closes, however many writes it made. `useScene` subscribes, which is why Stoat's readout and tree panel
  follow every button without code of their own.
- **The canvas repaints.** `<SceneCanvas>` listens to the scene too, and paints a frame after each write lands.
- **The version moves.** `scene.getVersion()` answers a number that only increases. Inside a batch it counts
  each write, so it can move by more than one per notice: compare versions for equality, never by difference.

A write can also cause more writes, and those join the same undo entry. Moving a child of a container that lays
out its children runs the **layout pass**, which writes the siblings' new poses into the same step. An app can
add an **edit pass** with `scene.addEditPass(pass)`: a function that hears what an edit did, once it has
landed, and answers ops that join the edit's entry. Undo takes the edit and everything its passes wrote back in
one step. Chapter 23 uses the layout pass and Chapter 25 covers edit passes.

## Writes that are not edits

Some writes change the scene without being anything the user did: a simulation stepping poses every frame, or a
file streaming in. `scene.untracked(fn)` runs `fn` with every write applied and none recorded. Subscribers
still hear it, once, but undo never restores it: the next recorded edit starts from wherever the untracked
writes left the scene. `applyBatch` throws inside `untracked`, because recording is all it is for.

A write can also be refused. Chapter 5 locked the backdrop's layer, and every edit to a locked node throws
before anything is written, naming the node and the edit. Inside a batch, that throw takes back the whole batch.
So Stoat asks first: `canRecolor` and its neighbors in `edits.ts` read `scene.isLocked`, each button is disabled
by the function its edit checks, and `canDeleteBox` asks about everything in `scene.removalClosure`, because a
locked label refuses the delete of its box. Code that has to change a locked node wraps the change in
`scene.unlocked(fn)`, which lifts the guard for `fn` and records as usual. Undo and redo are never refused: they
restore a state that was legal when it was recorded.

## An app's own ops

The kit ops cover what a scene holds. An app with state of its own that belongs in the same undo history
teaches the scene a kind of op. `scene.registerOp(kind, { apply, revert, coalesceKey? })` names a kind and how
to apply and revert a payload of it. `scene.recordOp({ kind, payload })` applies a payload as an edit:
one undo step, or part of the open batch. The payload should be plain data, because a saved history stores it
under the kind's name, and a scene that restores that history has to register the kind first (Chapter 11).

The `kit:` prefix is the scene's own, and so is `revert:`, which names each kit op's inverse; `registerOp`
throws on either. Registering a different handler under a kind already taken throws too, unless it passes
`{ replace: true }`, as hot reload does. [Changing a scene](reference/03-the-scene/12-changing-a-scene.md#registered-ops)
has the rest.

## The example

This step is Chapter 5's app with a second row of buttons. "Add box" fills the next of four slots under the
backdrop, each in its own colors, with one `scene.batch` around two `add` calls. "Delete box" removes the newest
added box with one `ops.delete`, and its label goes with it. "Recolor" builds one `ops.setData` per box and
applies them with one `applyBatch`, so Start takes Done's gradient, Work takes Start's blue, and Done takes
Work's green. Each button makes one entry, and the readout shows its label.

## Testing the step

```tsx
--8<-- "stoat/src/steps/06-ops/Stoat.browser.test.tsx"
```

The tests set the view to 100%, so world units are CSS pixels, and read the canvas back. Adding a box paints its
fill over a point of bare page and adds exactly one undo entry, though it made two nodes; deleting it uncovers
the page again with one more. Recoloring moves Start's blue into the Work box and records one entry for three
writes. The last two resize the sidebar and shorten the frame, and check that the panels stay beside the canvas.
They run in a real browser because jsdom has no WebGL, and `expect.poll` waits for the frame that paints after
each click.
