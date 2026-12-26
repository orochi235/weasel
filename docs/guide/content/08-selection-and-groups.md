# 8. Selection and groups

Stoat can change its document from buttons, and undo every change. Each button so far acts on a node it names
in code. This chapter lets the user say what to act on. A list beside the canvas names every box and group, and
clicking a row selects it; Shift-click selects a run of rows, and Cmd-click (Ctrl-click off Apple platforms)
adds a row or takes it out. The canvas outlines what is selected. Two new buttons, "Group" and "Ungroup", put
the selected nodes in a new group and dissolve a selected one:

```weasel-embed
chapter: 8
width: 832
height: 600
```

The selection and the canvas that draws it, in `Stoat.tsx`:

```tsx
--8<-- "stoat/src/steps/08-selection/Stoat.tsx:use-selection"
```

```tsx
--8<-- "stoat/src/steps/08-selection/Stoat.tsx:scene-canvas"
```

The list is a component of its own, `SelectionList`, and grouping lives in `groups.ts`. The rest is Chapter 7's
app.

## Selection is state, not structure

The **selection** is the set of node ids an edit acts on next. It belongs to the editing session, not to the
document: it is never saved with the scene, it has no id, and selecting something is not an edit. A scene keeps
the current one so that history can restore it, which is the subject of a section below.

Code reads and writes a selection through a `SelectionApi`:

| Member | What it does |
|---|---|
| `current` | The selected ids, for rendering. |
| `get()` | The same, read at the moment of the call. Event handlers use it, where a `current` captured at render could be stale. |
| `set(ids)` | Replaces the selection. |
| `add(id)`, `remove(id)`, `toggle(id)`, `clear()` | Change it one id at a time, or empty it. |
| `contains(id)` | Whether `id` is selected. |
| `applyClick(id, modifiers)` | Changes it as a click on `id` with those keys held would, under the click policy below. |

The selection is never changed in place. Each change makes a new array, and until the next one the array keeps its
identity, so a reader can tell whether the selection changed by comparing arrays. A selection worth keeping is the
app's to keep: hold the ids, and pass them back to `set` to restore it. weasel has no saved-selection type and
needs none.

## Who holds it

The ids live in the scene. `scene.getSelection()` answers them, and `scene.setSelection(ids)` writes them, keeping
only the ids the scene allows: each once, each naming a node, none locked or hidden, and none whose ancestor is
also in the list. A selected node holds its whole subtree, so the scene keeps the outermost of the ids it is
given. `scene.selectable(ids)` answers what `setSelection` would keep.

A `SelectionApi` is a view over that store with a click policy attached. Stoat makes one with `useSelection`,
from `@weasel-js/editing`, and passes the scene as the store to keep it on. Without `scene`, the hook would hold
a selection of its own that nothing else sees and that undo could not restore.

The canvas takes the same api as its `selection` prop and draws what it holds. Its other form is a set of
options, from which the canvas builds its own selection over the scene; a canvas given neither, with no preset
that builds one, keeps a **viewer selection** (`viewerSelection`), which reads the scene's ids and ignores every
write. That was Stoat's canvas through Chapter 7. `<SceneCanvas selectable={false}>` goes further: nothing the
canvas runs writes the selection, while the app's own api still does.

Stoat holds the api in its top component and hands it to the list as a prop. A panel that cannot reach it that
way reads `useSelectionContext()`, into which a canvas publishes its selection.
[Selection](reference/03-the-scene/16-selection.md#who-owns-it) has the context and the rest of the owners.

## Drawing it

Drawing the selection is behavior a canvas turns on, so it comes in a **preset**, a bundle of behavior passed
in the canvas's `features` prop. Stoat turns on one, `outline` from `@weasel-js/editing/presets`, which draws a
line around each selected node in the `selectionOverlay` slot Chapter 4 listed. The line is drawn in screen
pixels, so it keeps its width at any zoom. Chapter 17 covers presets.

The canvas still selects nothing when it is clicked: binding a click to selection is Chapter 13's. With the
resize handles of Chapter 14, several selected nodes also share one box drawn around them all, whose corner
handles resize the set. Chapter 18 covers how that chrome is built and hit.

## Click policy

What a click does to the selection is the selection's policy, not the canvas's or the list's, so a click on a
canvas and a click on a list row follow the same rules. `useSelection` takes the policy beside `scene`:

| Option | Default | What it sets |
|---|---|---|
| `mode` | `'single'` | `'single'` replaces the selection on every click. `'multiple'` lets the keys below add and range. |
| `extend` | Cmd on Apple platforms, Ctrl elsewhere | The key whose click adds the id, or removes it if selected. |
| `range` | `'shift'` | The key whose click selects every id from the last one clicked to this one. |
| `order` | The scene's paint order | The sequence a range walks. |
| `initial` | `[]` | What an empty store starts with. |
| `lock` | `false` | `true` makes every write through the api do nothing. |

`'single'` is a rule about clicks, not a cap on the selection: `set` and a marquee can still select several
nodes. Stoat asks for `'multiple'` and gives `order` as the list's rows, so Shift-click walks the list as the user
sees it. A range that crosses a group and its members keeps only the group, by the scene's rule above.

The list is the kit's `ItemList`: a column of rows, each with an `id`, a `label`, and whether it is `selected`.
The list reports a click on a row, or Enter or Space on it, through `onAction`, with the row's id and the keys
that were held, and Stoat hands those to `applyClick`. The scene would drop a hidden or locked node from the
selection, so a click on its row would only clear what was selected: Stoat asks `scene.selectable` first, does
nothing for such a row, and marks it `aria-disabled`. A row is selected while `contains` says so:

```tsx
--8<-- "stoat/src/steps/08-selection/SelectionList.tsx"
```

Underneath, these rules are a package of their own. `@weasel-js/select` answers which ids a press selects with
no React, no DOM, and no scene: `intentOf(modifiers, policy)` says whether a press replaces, toggles, or ranges,
`select(state, id, intent, context)` answers the selection after it, and `outermost(ids, parentOf)` is the
subtree rule. `useSelection` is built on them, and so are the lists and grids of the UI kit that Chapter 30 covers.
[Selection as a value](reference/02-foundations/08-selection-as-a-value.md) has the package.

## Selection and history

Changing the selection is never an undo entry: a user who clicks around and then presses Undo expects the last
edit taken back, not the last click. Each entry records the selection around its edit instead. Undo puts back
the selection the user had when they made the edit, and redo puts back the one they had when they undid it. So
undoing "Group" in Stoat removes the new group and selects the boxes it was made from, whatever was selected in
between.

The selection also changes without anyone writing it. An edit that removes, hides, or locks a selected node
drops it from the selection, and so does one that puts a selected node under another selected node. Lock the
`boxes` layer in the tree panel and every row of the list is deselected; "Delete box" drops the box it deletes.

## Groups

A **group** is a node, `kind: 'group'`, and its members are its children, as Chapter 5 set out. Grouping is
therefore an edit to the tree: add a group node, move the members under it, and rewrite each member's pose so
it is measured in the group's frame. Ungrouping is the reverse: move each child out to the group's parent,
rewrite its pose in that frame, and remove the empty group. Both are one undo entry, and neither moves anything on
screen.

Stoat's grouping takes the selected nodes when they share a parent and a layer and none of them, nor that parent,
is locked, and returns null otherwise. The group goes on the members' layer, since a child may not stand on a
layer below its parent's; that is the kit's rule for its own `group` action too:

```ts
--8<-- "stoat/src/steps/08-selection/groups.ts:group-members-of"
```

`inPaintOrder(scene, nodes)` sorts them back to front, whatever order they were selected in. The group's box is
`unionAabb` of their poses, which takes a turned member's corners into account, and `slotAbove(scene, parent,
front)` puts the group where the frontmost member was, so whatever painted above every member still does. The
scene's composition, which Chapter 5 introduced, does the frame arithmetic: `decompose(frame, pose)` re-expresses
a pose inside a frame, and `compose(frame, pose)` carries a pose stored in a frame back out to the frame's own
parent:

```ts
--8<-- "stoat/src/steps/08-selection/groups.ts:group-selection"
```

Each function ends by selecting what the user is now looking at: the new group, or the members it freed. The
batch has already recorded the selection the user started from, so undo restores it.

This is the smallest grouping Stoat needs, and it refuses members under different parents. The kit's own
`group` and `ungroup` handle that case, nested groups, and pages; they are actions, and Chapter 9 swaps
Stoat's buttons over to them. [The tree](reference/03-the-scene/03-the-tree.md#group-and-ungroup) has their rules.

A selection is never stored as a group, and a group is never a way to remember a selection. The two answer
different questions. A group is part of the document: saved with it, undone with it, drawn, and moved as one
when its pose changes. A selection is where the user's attention is right now, and it has none of those
properties. An app that wants named selections keeps arrays of ids, as above.

## What edits act on

Stoat's group functions read the selection directly. The kit's editing actions do not: they read **operands**,
the ids an edit acts on, and hand back the ids it leaves to act on next. By default the operands are the
selection, so an edit acts on what is selected and selects what it made. An app can point them elsewhere, at a
list of ids no selection names, and Chapter 10 shows how.

## The example

This step is Chapter 7's app with a selection added. `useSelection` keeps it on the scene in `'multiple'` mode,
ranging along the list's rows, and the canvas draws it through the `outline` preset. `SelectionList`, in the
sidebar's first panel, lists every box and group in paint order, indented by depth, and names a group by its
members. "Group" is enabled while the selected nodes share a parent and a layer and none is locked, and "Ungroup"
while a group is selected and neither it nor a member it would free is locked. "Move group" and "Turn group" are
disabled once the group they move has been ungrouped, as they are while it is locked. "Add box" now names each
box for the slot it fills and takes the lowest free one, and "Delete box" removes the box in the highest, which is the newest. Neither goes by
paint order, since grouping can move an added box under a group and change where it paints.

## Testing the step

```tsx
--8<-- "stoat/src/steps/08-selection/Stoat.browser.test.tsx"
```

The tests set the view to 100% and read the canvas back. Clicking Start's row draws the outline beside Start's
left edge; a Shift-click on Done selects Start and the group, since the group holds Done; an extend-click on
Start takes it out and the outline goes. Grouping Work and Done adds one group between them and their old one,
selects it, and leaves Work painted where it was; after a click on another row, Undo removes the group and
selects Work and Done again. Ungrouping the group frees both boxes in place and disables "Move group". The last
two resize the sidebar and shorten the frame, and check that the panels stay beside the canvas. They run in a
real browser because jsdom has no WebGL, and `expect.poll` waits for the frame that paints after each change.
