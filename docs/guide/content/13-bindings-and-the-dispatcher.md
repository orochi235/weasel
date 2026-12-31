# 13. Bindings and the dispatcher

Chapter 12 described gestures and Chapter 9 declared actions; this chapter joins them. A **binding** pairs a
gesture with an action, and Stoat gets its first two of its own: a click on a box selects it, under Chapter 8's
click policy, and a click on empty canvas clears the selection.

Once several bindings can match one input, something has to choose between them, so this step also shows the
choosing. In place of Chapter 12's gesture log is the canvas's own record of each input it resolved: every binding
that matched, in the order they were ranked, why each sat where it did, and what happened when its turn came.

```weasel-embed
chapter: 13
width: 832
height: 720
```

The canvas takes the new bindings through its `actions` prop, and the log sits under it, in `Stoat.tsx`:

```tsx
--8<-- "stoat/src/steps/13-bindings/Stoat.tsx:scene-canvas"
```

`bindings.ts` declares the two actions, and `DispatchLog.tsx` draws the log.

## A binding

A binding is plain data, a `GestureBinding`: `{ spec, actionId, opts }`. The spec is a gesture spec from Chapter 12,
the action id names what runs, and the options say where the binding is live and what it hands the action. A
binding runs nothing itself. For each input, the canvas's **dispatcher** gathers the live ones and decides which one
runs.

An action usually carries its own bindings, in its `defaultBinding`. Each entry there is a spec, or `{ spec, opts }`,
with no action id, since the action owning it is the one it runs. Stoat's select action binds a click:

```ts
--8<-- "stoat/src/steps/13-bindings/bindings.ts:select-action"
```

The spec takes a click anywhere, with any modifiers held. The binding does not filter on the modifiers because the
action reads them: `applyClick` gives Shift, and Cmd or Ctrl, the meanings Chapter 8's click policy gives them, so
a click on the canvas and a click on a list row agree.

The action finds what was clicked through the `hitAt` dep, which the canvas publishes. It answers from the same
picking the dispatcher uses to match a target, so the binding and the action never disagree about what is under the
pointer. Chapter 18 covers picking.

Most of the kit's actions come with bindings already, which is how Chapter 9's Delete key worked: the `defaultBinding` of
`delete` takes Delete and Backspace, with the id `delete.key`.

The options Stoat meets, and the ones later chapters add:

| Option | Says | Taught in |
|---|---|---|
| `id` | The binding's name, `<owner>.<role>` by convention: `stoat.select.click`. Without one it gets a positional id that moves when bindings are reordered. | This chapter |
| `params` | What the binding hands the action: `{ magnitude: 'big' }` on Shift+Right for `nudge.right`. A thunk is called each time the params are needed, so a value that changes mid-gesture is read fresh. | Chapter 9 |
| `views` | The views the binding is live in. | Chapter 37 |
| `over`, `inFields` | Which key bindings a key reaches. | Chapter 15 |
| `dragThresholdPx` | How far a drag travels before its action starts. | Chapter 14 |

What a binding's gesture must land on is not an option but the spec's `target`. For the `{ kindOf }` form,
`@weasel-js/routing` names the predicates the kit's actions share: `isBody`, `isEmpty`, `isResizeHandle`, and more.
[Bindings](reference/05-input/05-bindings.md) lists every option and predicate.

## Adding and changing bindings

`<SceneCanvas actions>` adds, replaces, and mutes actions on one canvas, keyed by id:

```ts
--8<-- "stoat/src/steps/13-bindings/bindings.ts:actions"
```

| Value for an id | Effect |
|---|---|
| A full action, for an id not registered | Registered beside the canvas's own actions. `stoat.select` is one. |
| A partial action, for an id already registered | Laid over the registered one. A `defaultBinding` given here replaces the action's bindings whole. |
| `null` | Mutes that id on this canvas. A sibling canvas sharing the registry keeps it. |

`actions={null}` mutes every one of the canvas's defaults at once. Pass a stable object, as Stoat does with a
module constant.

The kit's `clearSelection` has no binding of its own, because the kit's select tool binds it (Chapter 16 covers
tools). Nothing in this step registers it either, so Stoat passes the whole action, with a click on empty canvas
added as its `defaultBinding`.

An action's own bindings are **ambient**: live whenever the canvas is, whatever tool is active. Every binding in
this step is one.

To change a single key, the `actions` prop is the wrong tool, since it restates the whole binding list. Two other
props do smaller jobs:

| To | Use |
|---|---|
| Replace or remove one binding, by its id | `bindingOverrides`: `{ 'delete.key': unbound() }` |
| Add a binding beside an action's own | `tune`: an `ActionTuning` whose `bindings` are added after the action's |
| Replace, add, or mute a whole action | `actions` |

## One input, end to end

For each input, the dispatcher takes the same steps:

```mermaid
flowchart TD
  A[An input event] --> B[Gather every live binding, with its tier]
  B --> C[Match each binding's spec against the event]
  C --> D[Drop matches an exclusive claim bars]
  D --> E[Rank the rest]
  E --> F[Drop matches whose action's eligible rule is false]
  F --> G[Walk the list, best first, asking each action's enabled]
  G -- "true" --> H[Run it: handled]
  G -- "a reason, or 'pass'" --> G
  G -- "list ends" --> I[Unhandled]
```

Matching is Chapter 12's `matchSpec`. A **claim** is how a piece of chrome, such as a resize handle, keeps a press
from the bindings that do not know about it (Chapter 18). An `eligible` rule says where an action applies at all,
and it matters once an app has modes (Chapter 29).

`enabled()` has the last word. A binding can win every ranking step and still be passed over if its action
answers a reason: the walk goes on to the next candidate, and the input goes unhandled only when the list runs out.
Press Delete with nothing selected and the log shows it, `delete` declined with `selection-required` and the key
unhandled.

One input runs at most one action, except a hover, which runs every one that matches it. Two bindings of one action
with equal params are one **variant**, and the dispatcher asks each variant once, marking a second binding of it a
duplicate. [One input, one action](reference/05-input/06-the-dispatcher.md#the-pipeline) has each step in full.

## Which binding wins

The dispatcher ranks the matches by these rules, and the first rule that tells two apart decides. The last column is
what Stoat's log shows for it:

| Step | Rule | "Placed by" |
|---|---|---|
| 1 | A binding whose `views` names the view the input landed in outranks every binding that does not. | `view` |
| 2 | Tier: `hotkey` above `active` above `ambient`. | `tier` |
| 3 | Specificity, Chapter 12's four numbers, compared left to right. | `specificity`, with the number that decided |
| 4 | Of two still tied, an action whose `eligible` rule holds now outranks one with no rule. | `context` |
| 5 | Registration order. | `order` |

The tiers belong to tools and keys: a tool's bindings are `active` while it is the current tool, and a held key
that switches tools for a moment lifts them to `hotkey`. Chapter 16 covers both.

Click empty canvas in Stoat and two bindings match: `clearSelection`'s, whose spec targets `'empty'`, and
`stoat.select`'s, which targets anything. Both are ambient, so the tier ties, and specificity's first number, the
target, decides: 1 against 0. The log shows `clearSelection` first and fired, and `stoat.select` placed by
`specificity (target)` and `not-asked`, since the walk stopped above it. On a box only `stoat.select` matches, since
a box is not empty canvas.

## Asking without running

The dispatcher can answer what an input would do without doing it. `resolveOnly(event, ctx)` returns the candidate
a dispatch would run, or `null`. `explain(event, ctx)` returns the whole **dispatch record**, the same plain data
the log prints, marked `predicted: true`. Neither runs an invoker or changes anything. Hover cursors are built this
way: the canvas asks what a press at the pointer would run and shows that action's cursor. Prediction cannot see
an action that passes at run time, so it still names that action.

A `DispatchRecord` holds the input, every binding that `matched`, the ones a filter `dropped`, the survivors
`ranked` best first with each one's `placedBy` and `walk`, and what `fired`. The canvas keeps the records of real
dispatches in its **dispatch trace**, a ring of the last 200, and publishes it as the `dispatchTrace` dep.

A trace records only in development unless something watches it, so Stoat's log calls `watch()`. The ring holds
every input, matched or not, and a run of stray keys would push the last match out of it. So the log reads each
record as it lands and keeps the newest few that matched something:

```tsx
--8<-- "stoat/src/steps/13-bindings/DispatchLog.tsx:dispatch-log"
```

The grid under each record is the kit's `DataGrid`. Its columns can sort when their headers are clicked, and here
every one sets `sortable: false`, because the order of the rows is the ranking. Chapter 50's devtools read the same
trace.
[The dispatch record and the trace](reference/05-input/06-the-dispatcher.md#the-dispatch-record-and-the-trace)
lists every field.

## Passing

`enabled()` is told where the input landed, but not the modifiers held or how far a wheel turned, so it cannot always
decide. An immediate action's `run` hears all of that, and may return `'pass'`: having looked, it has nothing to do
here, and the dispatcher walks on to the next candidate as it would past a declined `enabled()`.

`stoat.select` passes when no node is under the click. Shift-click empty canvas: `clearSelection`'s spec holds no
modifiers, so under Chapter 12's strict rule it does not match, and only `stoat.select` does. It finds nothing,
passes, and with no one left the click goes unhandled; the log shows its walk as `empty-handle`. The selection is
untouched, which is what a Shift-click that misses should do.

## Not only canvases

The dispatcher is not tied to a canvas. `useGestureDispatcher` mounts it on any element, with an actions registry
and the providers the canvas mounts for itself, and the same matching, ranking, and walk decide what a press there
runs. The UI kit's controls work this way: a drag of a slider's thumb is an action, started by a dispatcher of the
control's own. So before writing a pointer handler for a new way of dragging, ask whether it is an action bound to
an existing gesture; usually it is, and the new code is the action. `usePageActions(actions)` binds actions' keys on
the page with no element at all.

## Testing the step

```tsx
--8<-- "stoat/src/steps/13-bindings/Stoat.browser.test.tsx"
```

The tests read the log as well as the result, because the record is what this chapter claims: which binding won, and
why. A click on empty canvas clears the selection, with `clearSelection` ranked first by its target and
`stoat.select` never asked. A Shift-click there passes and leaves the selection alone. Delete declines and goes
unhandled with nothing selected, and deletes Start once Start is.
