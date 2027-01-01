---
packages: [routing, ui-canvas, editing, path-tools]
---

# 6.16 The last operation

The **last operation** is the latest run of an action that declares a `params` form and committed exactly one
history entry. It is kept so its params can be changed after the fact: a change undoes that entry, puts back the
selection it ran on, and runs the action again with the new values, so the history still holds one entry for it.
`LastOperationPanel` draws it as a form, titled with the operation's label.

| Import | Carries | React |
|---|---|---|
| `@weasel-js/routing` | The types `LastOperation`, `LastOperationStore`, `SelectionSnapshotDep`, and `GestureWhere`. | None. |
| `@weasel-js/routing/react` | `lastOperationOf`, `useLastOperationStore`, and `useLastOperation`; the types `LastOperationKeeper` and `LastOperationHost`. | React is routing's optional peer (`>=18`), needed by this subpath. |
| `@weasel-js/core` | Re-exports `LastOperation`, `LastOperationStore`, `SelectionSnapshotDep`, and the three functions from its root. | A required peer. |
| `@weasel-js/ui-canvas` | `LastOperationPanel` and `LastOperationPanelProps`, from the root and from `@weasel-js/ui-canvas/components/LastOperationPanel`. Its stylesheet is `@weasel-js/ui-canvas/style.css`. | A required peer (`>=18`), with `@weasel-js/core`, `@weasel-js/editing`, and `@weasel-js/guides`. |

The keeper is built into every actions tree: an `<ActionsProvider>` with no parent makes one, and every action
resolved through the tree is wrapped by it. A host does nothing to turn it on beyond providing a `history` dep
and, so a rerun runs on the right nodes, a `selectionSnapshot` dep; `<SceneCanvas>` provides both.

An action's `params` form, `defineAction`, tunings, and the registry are
[§5.3](../05-input/03-actions.md#params-tunings-and-the-last-operation). An ongoing action's handle and a control
driving one through `begin` are [§5.7](../05-input/07-ongoing-actions.md). Tool options, whose values the panel
shows and writes back, are [§5.12](../05-input/12-tools.md#tool-options). Nested actions trees are
[§5.10](../05-input/10-input-scopes.md). Undo entries, coalescing, journals, and branches are
[§2.4](../02-foundations/04-history.md); a scene's history, [§3.13](../03-the-scene/13-history-on-a-scene.md).
The `PrefGroup` a form is written as is [§12.1](../12-settings/01-schemas.md), and the form drawn
on other surfaces, [§12.4](../12-settings/04-one-schema-every-surface.md). Commands that record params here
include an insert of a polygon or star ([§6.6](06-making-shapes.md#replaying-from-the-last-operation)), the path
commands and shaping strokes ([§6.8](08-paths.md#path-commands), [§6.8](08-paths.md#shaping-tools)), and the warp
drags ([§6.9](09-path-effects-and-warps.md#warp-tools)).

## What is kept

A run is kept only when all of these hold; anything else runs as it would without the keeper.

| Condition | Immediate action | Ongoing action |
|---|---|---|
| A form | The action has `params`, or a tuning gives it one (`ActionTuning.form`). | The same. |
| A form for this run | A function form answers a `PrefGroup`, not `null`, for the params the run resolved. | Asked at the commit, with the params the gesture resolved. |
| Something to replay | Nothing more: the keeper reruns it with new params. | The handle has `onEnd` and `replay`. |
| A history | The scope's `history` dep is present. | The same, read at the press. |
| One entry | The run pushed exactly one entry, later pushes coalescing into it, and changed the history no other way. Its result is not `'pass'`. | `onEnd` was called with `'commit'`, and what `start`, `onMove`, `onWheel`, and `onEnd` pushed between them is one entry. |
| Not an adjustment | It is not running inside a rerun. | The same. |

- **Sealed first.** Before a kept-eligible run, the keeper seals the stack it watches, so the run's entry stands
  alone rather than coalescing into the one before it.
- **A journal.** While a journal is open on the history, the entry is counted on the journal, the stack edits land
  on then (`editStackOf`).
- **Edits that are not the gesture's.** An edit made during a drag outside its own `start`, `onMove`, `onWheel`, or
  `onEnd`, such as a command run mid-drag, leaves the watch unclean, and the drag is not kept.
- **Gesture or control.** An ongoing run whose `InvocationCtx.params` is set at `start` was driven by a control
  through `ActionsRegistry.begin` (a slider), not by a gesture. Its params are the last update's, whole; a
  gesture's are its binding's `opts.params`. The difference also decides whether a tool switch ends it
  ([When it ends](#when-it-ends)).
- **One at a time.** Keeping a new run replaces the one held, and stops watching the old one's history.

An ongoing invoker that can return a replayable handle declares `replays: true`. The keeper seals history
before its press starts, even when that particular handle omits `replay`.

## What is recorded

| `LastOperation` field | Value |
|---|---|
| `id` | The action's id. |
| `runId` | The run's identity, preserved across adjustments. Custom stores should supply a fresh number for each new run. |
| `label` | The form's `name`, else the action's `label`. |
| `schema` | The form answered for this run. |
| `values` | One value per leaf of `schema`, keyed by the leaf's dotted path: the value the run's params hold at that path, else the leaf's `default`. |

The params read are the run's resolved params: every tuning's, root first and those marked `under` first, with
what the run was handed laid over them (an immediate run's `trigger` or binding params; a gesture's binding
params; a control's last successful update). A gesture keeps the params it last read before writing its commit entry. The keeper takes a release snapshot
for handles that never resolve their binding params. What its handle's `params()` answers once it has ended is laid
over those: params the commit took from what it edited rather than from its binding.

A tuning's `form` is merged into the action's own: the tuning's leaves first, then the action's, an action leaf
replacing the tuning's under the same key, and the action's `name` winning where it names itself. A tuning form
marked `as: 'bar'` is drawn as a form here. This is how a tool's options appear beside the action's params: the
tool's options tuning answers its `prefs` while that tool is the live one, and `null` otherwise.

The selection is captured too, as the `selectionSnapshot` dep's `take()` answers it: before an immediate run, and
at a gesture's press. A run with no such dep captures none.

## The store

One `LastOperationStore` per actions tree, kept at its root and shared by every nested scope.

| Member | Signature | Does |
|---|---|---|
| `get` | `() => LastOperation | null` | The operation, or `null` once it has ended or been dismissed. |
| `subscribe` | `(listener: () => void) => () => void` | Hears every change: a new operation, an adjustment, an end. Returns the unsubscribe. |
| `adjust` | `(patch: Readonly<Record<string, unknown>>) => boolean` | Reruns the operation with `patch`, keyed by leaf path, laid over its values. Returns whether it ran ([Adjusting](#adjusting)). |
| `dismiss` | `() => void` | Forgets the operation. The scene and the history stay as they are. |

`LastOperationKeeper` is the class implementing it, exported as a type only. `LastOperationHost` is the type of
what the keeper reads from the scope an operation ran in: its history, its selection, the params a run starts
with, whether an action would run, and the tunings that keep params.

## Adjusting

`adjust(patch)` does these in order:

1. **Checks the history.** If the scope's `history` dep is now a different history, a journal opened or closed
   since, or the top of the undo stack is no longer the operation's entry, it dismisses and returns `false`.
2. **Merges.** `patch` is laid over `values` by path, and the result is read back through the form, so each leaf
   gets a value and a path the form lacks is dropped.
3. **Undoes** the operation's entry, after capturing the selection as it stands now.
4. **Restores** the selection the operation ran on.
5. **Reruns.** An immediate action is run again through the action live for its id in the scope, with its first
   run's resolved params and the merged values set at their paths over them. An input from a dispatcher
   keeps its gate point, carried content, and view, and reads that view's current dependencies. A gesture's handle is called with `replay(params)`, the same merge of what it resolved at
   its end. The stack is sealed first and watched as a new run's is.
6. **Retires the old entry.** On success, the undone entry is put out of reach: dropped from the redo stack when
   the rerun pushed nothing, and dropped from the branches a branching history kept it in (`dropBranch`) when the
   rerun pushed its own. Neither Redo nor a branch switch brings back the value the panel replaced.
7. **Keeps the values** ([Where a change is kept](#where-a-change-is-kept)), records them as the operation's
   `values`, and tells subscribers.

The rules that bite:

- **A rerun that cannot run** returns `false` and dismisses. It cannot run when no action is registered for the
  id, the one there is no longer immediate (for a command), its `eligible` rule refuses, its `enabled` refuses, an
  immediate run answers `'pass'`, or the rerun throws (logged as `weasel last operation: rerunning "<id>" threw`).
  A gesture's rerun also needs the very descriptor its handle came from still registered, retuned or not: one
  registered under the id since, `useAction` given a new object included, does not answer for its predecessor's edit.
  Dispatcher input is offered to `enabled` with its original gate point, view, and carried content.
  Registry commands and controls use the point and view their params carry. A journal the failed rerun left open is canceled with its edits. If
  the rerun then left nothing on the history, the undone entry is redone and the selection put back as it was before the
  adjustment, so the scene is unchanged. A rerun that committed something and then threw leaves what it committed.
- **More than one entry.** A rerun that pushed more than one entry, or changed the history any other way, still
  counts as run and returns `true`, but the operation is dismissed afterward: the next adjustment could undo only
  one of them.
- **Nothing pushed.** A rerun that changed nothing is still the operation, now with no entry. The next adjustment
  skips the undo and reruns.
- **Not re-entrant.** An `adjust` called during another returns `false` and changes nothing. Runs made inside a
  rerun are not kept, and the history changes a rerun makes do not end the operation.
- **A tuning's keep that throws** is logged (`weasel last operation: a tuning keeping the params of "<id>" threw`);
  the adjustment stands.

## Where a change is kept

A value the panel sets is meant to hold for the next run as well. Where it goes depends on the action's tunings
([§5.3](../05-input/03-actions.md#params-tunings-and-the-last-operation)):

| The action's tunings | Receives | What |
|---|---|---|
| A tuning with `bindKeep` | The function its `bindKeep()` answered when the run was kept, or nothing where it answered `null` | The leaves `patch` set, nested. Bound at the run, so a later run, a tool switch, or the tuning being replaced does not move where a change to this operation lands. |
| A tuning with `keep` and no `bindKeep` | `keep(params)`, read at the change | The same leaves, nested. |
| Neither | The actions tree, as session params | Every merged value, nested, as a tuning of its own for the rest of the session. |

Only leaves the form covers are handed on, so a value the panel did not touch is not written over a newer one.
Session params lie over every tuning marked `under` and under every other; an action with any `keep` or
`bindKeep` tuning gets none. Setting them tells the tree it changed, so descriptors resolved after read them.

The tool options tuning (`tuneToolOptions`) is the shipped `bindKeep`: it writes a change back to the
`toolOptionValues` dep for the tool whose options the run showed, live or not, so the options row and the next
drag read what the panel set.

## When it ends

| Event | Ends |
|---|---|
| Anything else reaches the history: an edit, an undo or redo, a step on the history while the operation's entry sits in a journal | Every operation. |
| A journal it ran inside is suspended, committed, or canceled | Every operation. |
| `dismiss()`, the panel's close button | Every operation. |
| `adjust` finds the history moved on, or the rerun cannot run or leaves more than one entry | Every operation. |
| The active tool changes (the dispatcher ends the outgoing tool's gestures and calls the keeper's `toolLeft`) | An operation bound by the outgoing tool on that canvas. Commands, controls, and operations on other canvases stay adjustable. |
| A journal opens over the operation’s history or journal | The operation in the covered stack. |
| The actions scope it ran in unmounts | One that ran in that scope. |

## Scopes

The store lives at the root of the actions tree, so every nested `<ActionsProvider>` and every view's scope share
one last operation. Each scope wraps the actions resolved through it with a host of its own, which reads the deps,
tunings, and live descriptor the way `trigger` does there: from the scope itself, or for a scope that descends (a
yoke), from its active leaf. A command's rerun therefore runs the descriptor live for the id now, which may differ
from the one that first ran; a gesture's replays the handle it kept, only while its own descriptor is still the live one. `lastOperationOf(registry)` reaches the store from any registry of the tree.

## The selection snapshot

`SelectionSnapshotDep` is `{ take(): () => void }`: `take` captures every selection the host holds, and calling
what it returns puts all of it back. It is the `selectionSnapshot` dep. The keeper takes one at the run and puts it
back before each rerun, so an action that changed the selection (one that selects what it made) reruns on what it
first ran on. `<SceneCanvas>` publishes one that captures the node selection and, in path edit, the edited node's
selected anchors; it restores the anchors only while the same node is still being edited.

## Writing an action that replays

- **A command** needs only `params`. The keeper reruns its invoker with new params, so `run` must read every
  value it uses from its params. A function form returning `null` for some runs (`insertParams` for a shape with
  no form) leaves those runs unkept.
- **A gesture** needs `params` and a handle with `replay(params)`. `replay` recomputes the commit from what the
  gesture recorded, never the live pointer: its start state, the pointer at the end or every move where the path
  matters (Tug keeps every move, since a bend's length depends on the turns), and the modifiers held. It commits
  one entry, as `onEnd` did, reads `params` rather than `opts.params`, and may run any number of times. A gesture
  that cannot be recomputed faithfully leaves `replay` out, and its action gets no panel. A `replay` that committed
  nothing (its dep declined the new params) answers `false`, and the keeper redoes the entry it undid, as for a
  rerun that cannot run; any other answer is taken as committed. Signal it this way rather than by throwing, which
  logs an error for an ordinary refusal.
- **Params from what it edited.** A handle's `params()` answers params the commit took from the thing edited
  rather than the binding (a held warp's own grid and tolerance). They are shown over the resolved params and
  handed back to `replay`, so changing one field leaves the rest as the gesture found them.
- **A control-driven edit** (a live path command's slider through `begin`) is kept like a gesture, from the
  params of its last update; its handle's `replay` reruns it on the paths as they were at its start.

In path-tools, `lastOperationHarness(deps, actions)` (`packages/path-tools/src/shared/testing/lastOperation.tsx`,
a test helper, not exported) registers actions over a `history` and a `selection` with a snapshot dep, and drives
a drag's replay as the panel does.

## Reading it { .react }

| Name | Signature | Answers |
|---|---|---|
| `lastOperationOf` | `(registry: ActionsRegistry | null) => LastOperationStore | null` | The store of the tree `registry` belongs to; `null` for a registry that is not the kit's. Not a hook. |
| `useLastOperationStore` | `() => LastOperationStore | null` | The store of the tree in scope; `null` outside an `<ActionsProvider>`. |
| `useLastOperation` | `(store?: LastOperationStore | null) => LastOperation | null` | What `store` holds, rerendering on change. `undefined` reads the store in scope; `null` answers `null`. |

## `LastOperationPanel` { .react }

The operation as a panel: a `<section>` named for the operation's label, a heading with the label, a close
button, and a `PrefsForm` of the schema in `list` layout at the operation's values. Each field change calls
`adjust({ [path]: value })`; the close button calls `dismiss()`. It renders nothing while there is no store or no
operation.

| Prop | Type | Default | Meaning |
|---|---|---|---|
| `store` | `LastOperationStore | null` | The store of the actions tree in scope | Where the operation comes from. `null` renders nothing. |
| `closeLabel` | `string` | `'Close'` | The close button's accessible name. |
| `className` | `string` | none | Added to the panel's own class. The panel sets no position of its own; this places it. |

The panel is 260 px wide, drawn with the theme's surface, border, and radius tokens. Draw places it at the
bottom left of the workspace through `className` (`apps/draw/src/ui/LastOperation/LastOperation.tsx`).

## Read from

In `packages/routing/src/interactions/actions/`: `lastOperation.ts`, `lastOperationStack.ts`,
`lastOperationValues.ts`, `useLastOperation.ts`, `scopeOperationHost.ts`, `tunedForm.ts`, `tuning.ts` (`keep`,
`bindKeep`, `form`, `under`, `keepParams`, `bindKeeps`, `keepsParams`, `underFirst`, `tunedParams`), `action.ts`
(`params`), `invoker.ts` (`InvocationCtx.params`, `OngoingHandle.params` and `replay`), `ActionsProvider.tsx`
(the keeper at the root, `tuningsOf`, `hostLeft` on unmount), and `scopeNode.ts` (`start`);
`packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx` (`endOutgoingTool`);
`packages/routing/src/tools/tuneToolOptions.ts`; `packages/routing/src/index.ts` (the `selectionSnapshot` dep) and
`react.ts`; `packages/core/src/barrel/routing.ts`; `packages/core/src/canvas/deps/selectionSnapshot.ts` and
`packages/core/src/canvas/SceneCanvas/useSceneStandardActions.ts`;
`packages/ui-canvas/package.json`, `packages/ui-canvas/src/index.ts`, and in
`packages/ui-canvas/src/components/LastOperationPanel/`, `LastOperationPanel.tsx`, `LastOperationPanel.module.css`,
and `index.ts`; `packages/editing/src/actions/insert/params.ts`; `packages/path-tools/src/tug/tugPath.ts`,
`packages/path-tools/src/pathCommands/livePathEdit.ts` and `simplifyOffset.ts`, and
`packages/path-tools/src/shared/testing/lastOperation.tsx`; and
`apps/draw/src/ui/LastOperation/LastOperation.tsx` (2026-12-13).
