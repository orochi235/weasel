# 14. Drags: ongoing actions and previews

Every action so far has run once and finished: a click selects, a key deletes. A drag is different. It lasts as
long as the button is held, it should show its result on every frame, and it should leave one undo step behind,
not one per frame. This chapter adds dragging to Stoat. Drag a box and it moves, with a live preview; select one
and drag a corner handle and it resizes, never smaller than 60 by 40; let go and the history gains one entry;
press Escape before letting go and nothing changes. A select on the toolbar, "Drag with", switches the
canvas between the kit's move and resize and a move action Stoat writes itself, so the two can be compared.

```weasel-embed
chapter: 14
width: 832
height: 720
```

Stoat's own move is `move.ts`, new in this step:

```ts
--8<-- "stoat/src/steps/14-drags/move.ts"
```

`Stoat.tsx` registers it, or turns on the kit's presets in its place, and the rest is Chapter 13's app.

## An ongoing action

Chapter 9 said an action's invoker is **immediate**, run once to completion, or **ongoing**, a phase that lasts
as long as a drag. An ongoing invoker is `{ timing: 'ongoing', start(ctx, opts) }`. The dispatcher calls `start`
when the drag begins, with the same `InvocationCtx` an immediate action's `run` gets, and `start` returns an
**ongoing handle**: an object the dispatcher keeps while the drag is in flight. It feeds the handle each move
of the pointer and ends it exactly once.

| Handle member | Called |
|---|---|
| `onMove(ctx)` | On each move of the drag. `ctx.drag` holds `start`, `current`, and `delta` in world units, and `screenDelta` in CSS pixels. |
| `onEnd(ctx, reason)` | Once, when the drag ends: `'commit'` on a release, `'cancel'` on anything else. |
| `kind` | Not called: a tag such as `'move'` or `'resize'` that tells chrome what is running. The kit's resize handles hide while any handle with a `kind` is in flight. |

Every member is optional. Stoat's move answers all three, plus the preview members of the next sections.

Two rules shape how a handle is written. **Deps come once:** `start`'s `ctx.deps` holds what the action
`requires`, and every later `onMove` and `onEnd` gets an empty bag, so a handle closes over what `start` read.
Stoat's move keeps the scene and the ids it was handed. And **work from the press, not the last frame:** `drag.delta`
is the whole travel since the press, and Stoat's move adds it to the pose the document holds, never to the pose it
last showed. An action that moves the view, such as a pan, reads `screenDelta`, since a world delta changes as the
view moves.

The document can change under a drag: a second finger can press a toolbar button, and a key can lock or hide the box
being dragged. So Stoat's move asks the scene again on each frame and at the release, through one function, which keeps
the preview and the commit alike. A box nudged mid-drag lands at the nudge plus the travel, and one locked, hidden, or
removed mid-drag stays where it is.

Chapter 13 left one binding option for this chapter: `dragThresholdPx`, how far in CSS pixels a press must
travel before the action's `start` is called. It can sit on the invoker or on the binding, and the binding's
wins. Until the press travels that far, the gesture is held for this action and nothing else takes it; a release
short of it ends the gesture with `start` never called. Unset, an action starts as soon as the press is a drag
at all, at Chapter 12's 4 pixels.

## Showing without writing

A drag could write each frame to the document: call `scene.setPose` on every move. It would look right on the
canvas and be wrong everywhere else. `setPose` records an undo entry per call, so one drag would fill the history
with dozens of steps. A save made mid-drag would write a half-finished move. And everything that reads the
document, such as Stoat's tree panel, would see every frame as a real edit.

So weasel keeps two kinds of state apart:

| | Document state | Shown state |
|---|---|---|
| Written by | `setPose`, ops, batches | `scene.overrides` |
| Recorded in history | Yes | Never |
| Saved by `toJSON` | Yes | Never |
| Read by | History, saving, export, commands | Painting, picking, and anything derived from a node |

An **override** is what a frame says about a node without saying it about the document: a `pose`, an `alpha`
multiplied into its paint, a `path`, or a `data` function from the data the node stores to the data it is shown
with. They live in `scene.overrides`, a table the painter and the picker consult before the node's own fields.

The table has a shape made for frames. `set(id, entry)` stores an entry by reference, once. Each frame, the
writer mutates that entry in place and calls `commit()` once, which tells the painter the entries changed and
notifies subscribers; the canvas repaints from that, with no change to the scene's version. Forgetting `commit()`
is the one silent mistake: the painter caches each node's drawing by its pose object, so a mutation with no commit
paints the previous frame. `clear(id)` removes a node's override.

A drag, a running animation, and a text edit's unsaved draft all show themselves this way.
[Overrides](reference/03-the-scene/15-overrides.md) lists every member of the table.

## Previews from a handle

An ongoing action rarely writes the table itself. Its handle **proposes** what to show, and the canvas does the
showing:

| Handle member | Proposes |
|---|---|
| `previewIds()` | The ids this drag displaces, or `null` for none. |
| `previewPose(id)` | The pose one of them is shown at, in the frame the node's pose is stored in. |
| `previewData(id)` | The data one of them is shown with, for a drag that edits data, such as a color. |

`<SceneCanvas>` reads these on every move. Its **ghost layer**, a render layer named `preview-ghost`, paints each
previewed node, with the children it carries, at the proposed pose and at alpha 0.85 by default, and the scene's
own layers leave the node out at the place it was, so the original does not show through. A handle that sets
`previewHidesSource: false`, as a clone does, leaves the original where it is.

The canvas also runs `publishPreviews(scene, dispatcher)`, which copies every handle's proposals into
`scene.overrides`. The ghost alone is seen only by the canvas that painted it; published, the drag reaches every
reader of the scene, so a connector attached to the dragged box (Chapter 25) and a second view of the same scene
(Chapter 37) follow it. Stoat's move answers `previewIds` and `previewPose` and touches no table.

Some drags displace nothing. A marquee proposes a rectangle, not a pose, so its handle answers `overlay()`
instead: plain world geometry, such as a `'marquee'` with its `start` and `current` corners, that the canvas draws in its
`dispatcher-overlay` layer, with the style left to the painter. The other kinds are a lasso, a polyline, the
shape a drag-to-insert will make before its node exists, and a reason shown by the pointer when the drag cannot
land. [Overlays](reference/05-input/07-ongoing-actions.md#overlays) lists every kind's fields.

## One commit

A drag shows each frame through previews and writes the document once, when it ends with `'commit'`. Stoat's
move does that in one batch, as Chapter 6's `scene.batch(label, fn)`: every pose it moved, in one undo entry
labeled "Move". The preview needs no clearing. The dispatcher notifies the canvas after `onEnd` returns, so the
commit has landed in the document by the time the ghost goes, and no frame shows the box back at its start.

That ordering is the whole rule when an action writes overrides itself, as the kit's move and resize do:

1. At `start`, read the deps and claim the overrides the drag will write.
2. On each `onMove`, publish the frame's poses to the overrides. Never write the document.
3. On `'commit'`, build the edit once and apply it as one batch: one undo entry.
4. Then release the overrides, after the commit has landed. Released first, one frame paints the node at its old
   pose before the document catches up.
5. On `'cancel'`, release the overrides and write nothing.

Chapter 7's color slider coalesced writes into one history entry. Here the slider previews its fill with a
data override and records one Color entry on release. Escape drops the preview.

## Cancel

A drag ends with `'cancel'` whenever it ends without a release the user meant. Stoat's move then returns at once:
it wrote nothing, so there is nothing to put back, and the ghost goes with the handle.

| Cause | What happens |
|---|---|
| Escape during the drag | The drag's pointer session takes the key before anything else hears it. |
| `pointercancel` from the browser | An interrupted touch, a rejected palm. |
| Lost pointer capture | Only once the element that took the press has left the document. |
| The window loses focus | Every held pointer is canceled. |
| A tool change, or the canvas unmounting | The dispatcher cancels every gesture in flight. |
| A hand-off | The handle that passed the drag on ("Handing a drag on", below). |

A move that arrives with no button held reads as the release that never came, and commits.
[Cancel](reference/05-input/07-ongoing-actions.md#cancel) has the full list.

## Several writers

One node can have several overrides at once: a drag on a box an animation is playing on. Each writer's entry
is a **ply**, laid over the ones set before it: the topmost pose wins, alphas multiply, and releasing a ply shows
what lies under it. A writer that publishes whole frames takes a **hold**, `scene.overrides.hold()`, whose
`set(poses)` publishes a frame and whose `drop()` releases what it holds without touching another writer's plies.
`publishPreviews` is one hold, and the kit's move another. Chapter 42 returns to plies and holds.

## Behaviors

The kit's transform actions take **behaviors**: small objects that change what a drag does without changing the
action. A behavior is an `ActionBehavior`, with optional hooks the action calls as its gesture runs.

| Hook | Called | May |
|---|---|---|
| `onStart(ctx)` | As the drag opens. | Record what it needs. |
| `onMove(ctx, proposed)` | Each frame, in order. Each sees what the ones before it made of `proposed`. | Return a reshaped proposal: a clamped translation, a box held to a size. |
| `onEnd(ctx, end)` | On a commit, for every behavior. | Return ops to commit instead of the action's own, `null` to abort, or nothing to leave it to the action. |
| `onCancel(ctx)` | Instead of `onEnd`, when the drag is canceled. | Undo what `onStart` began, such as a timer. |
| `onSettled(ctx, committed)` | Once, after the commit or the cancel. | Clean up. |

The first `onEnd` answer that is not `undefined` wins, and the array's order is the only priority. What
`proposed` holds depends on the action: a move's is a translation, a resize's a box and the corner it is anchored
at. The kit ships several, from `@weasel-js/editing`:

| Behavior | For | Does |
|---|---|---|
| `clampMinSize({ minWidth, minHeight })` | resize | Stops a box shrinking past a minimum. The anchored edge stays put. |
| `clampMove({ bounds })` | move | Keeps the dragged nodes inside a rectangle. |
| `snapBackOrDelete({ radius, onFreeRelease })` | move | A release near the start puts the nodes back; one far from it puts them back too, or deletes them. |

Stoat holds its boxes to at least 60 by 40:

```tsx
--8<-- "stoat/src/steps/14-drags/Stoat.tsx:drag-options"
```

A move takes its behaviors from the binding, in `opts.behaviors`, or from `<SceneCanvas selectTool.move>`.
Resize reads them from the `resizePolicy` dep, which the canvas publishes from `selectTool.resize`, as here. An
action runs only the behaviors it was written to run: Stoat's own move takes none.
[Behaviors](reference/05-input/08-behaviors.md) lists every hook's context and every built-in.

## Handing a drag on

Sometimes an action matches a drag and then finds it has nothing to do with it. Chapter 13's select action
returned `'pass'` from `run` when no node was under the click, and the dispatcher offered the click to the next
candidate. An ongoing action has two ways to say the same:

| Way | When to use it |
|---|---|
| Return an **empty handle**, `{}`, from `start` | The press alone settles it: a missing dep, the wrong node, nothing selected. Nothing is in flight yet, so the dispatcher moves to the next candidate with nothing to cancel. |
| Return `'pass'` from `onMove` | Only the drag's direction or distance settles it, such as a drag that means one thing sideways and another downward. |

Stoat's move returns an empty handle when it has no scene or no operands. A handle carrying none of the members
that do something counts as empty, so `{}` is enough.

`'pass'` hands on a drag already running. The passing handle ends with `'cancel'`, the press is ranked again
without it, and the next action that takes it starts as if it had won the press, with the trail drawn so far.
A drag never returns to an action that passed it, so a chain of passes always ends.
[Hand-off](reference/05-input/07-ongoing-actions.md#hand-off) has the steps.

## The kit's move and resize

The kit's `move` and `resize` actions, from `@weasel-js/editing`, have the shape of Stoat's move: a `start` that
reads deps and returns a handle, frames published as overrides, one commit, and nothing written on a cancel. They
do the parts Stoat's move leaves out. Stoat's move adds the world delta to the pose each node stores, which is
right only for a node whose parent is not turned: turn the group, select Work in the list, and drag it, and Work
slides off at an angle to the pointer. The kit's move works out each node's pose in its parent's frame. It also
selects an unselected box as the drag begins, where Stoat's move needs a click first; it clones on Alt-drag; it
snaps once the canvas has something to snap to (Chapter 19); and it runs behaviors.

Stoat turns them on as presets, and registers its own move when the select asks for it:

```tsx
--8<-- "stoat/src/steps/14-drags/Stoat.tsx:mover"
```

```tsx
--8<-- "stoat/src/steps/14-drags/Stoat.tsx:scene-canvas"
```

The `move` preset registers the action and binds a drag on a box's body to it. The `resize` preset registers
`resize`, draws a handle at each corner and edge of the selection, and binds a drag on a handle. A box's label
is a child with a size of its own, so resizing a box leaves its label where it was; Chapter 23 covers what a
container does for its children. Chapter 17 covers presets, and Chapter 18 the handles.

## The example

This step is Chapter 13's app with dragging added. `move.ts` declares `stoat.move`, bound to a drag on a selected
box. `Stoat.tsx` adds the "Drag with" select, a second `Select` on the toolbar: its default, "the kit's move and
resize", turns on the `move` and `resize` presets with `clampMinSize`, and "Boxes' own move" registers
`stoat.move` instead. Either way the history gains one entry per drag, and Chapter 13's log records each drag with
the binding that won it.

## Testing the step

```tsx
--8<-- "stoat/src/steps/14-drags/Stoat.browser.test.tsx"
```

The tests set the view to 100%, so a world unit is a CSS pixel, and drive the canvas with pointer events. With
Stoat's own move, a drag held mid-way shows Start gone from its place and adds nothing to the history, and the
release adds one "Move" entry and paints Start where it landed. Escape mid-drag puts Start back and adds nothing.
The kit's move takes an unselected box in one drag, as one entry, and its resize handle, dragged past the
minimum, leaves Start 60 by 40. The last two shrink the window and find the panels, the log, and the whole page still in
reach. They read pixels because a preview exists only in what is painted, never in the
document, and they run in a real browser because the canvas needs WebGL and the dispatcher measures real pointer
events against the canvas's rect.
