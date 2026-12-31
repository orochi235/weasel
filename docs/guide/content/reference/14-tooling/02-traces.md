---
packages: [routing, core, devtools, history]
---

# 14.2 Traces

A **trace** is a rolling record of what the engine decided, kept for a reader outside the code that decided it. A
canvas keeps three: the **dispatch trace**, one record per input the dispatcher resolved and per mode switch; the
**coordinate trace**, one record per client-to-world conversion; and **history steps**, one record per change to a
scene's undo stack. Each is a `TraceRing`, a buffer that keeps the last entries pushed and hands them out after a
cursor. A ring records in a development build, and in any build while something watches it.

| Names | Import from |
|---|---|
| `TraceRing`, `createTraceRing`, `DispatchTrace`, `createDispatchTrace`, `TraceLogEntry`, `ModeSwitchLogEntry` | `@weasel-js/routing`, or `@weasel-js/core/routing` |
| `DispatchRecord`, `DispatchRecordInput`, `RecordCandidate`, `DroppedCandidate`, `RankedCandidate`, `PlacedBy`, `WalkStep`, `SpecificityPart` | `@weasel-js/routing`, `@weasel-js/core`, or `@weasel-js/core/routing` |
| `CoordTraceEntry`, `CanvasInspection`, `CanvasInspectionChange` | `@weasel-js/core` |
| `HistoryStep` | `@weasel-js/history`, or `@weasel-js/core` |
| `DevtoolsHistoryRecord`, `DevtoolsHistoryOp`, `DevtoolsHistorySlice`, `DevtoolsTraceSlice` | `@weasel-js/devtools/protocol` |

`@weasel-js/routing`'s root uses no React; React is its optional peer (`>=18`), needed under
`@weasel-js/routing/react`, where `useGestureDispatcher` makes and publishes the dispatch trace. `@weasel-js/core`
needs React ([§1.2](../01-orientation/02-packages.md)), and the coordinate trace exists only inside a
`<SceneCanvas>`, which sources the `inspection` dep that holds it. The history-step records are made by
`@weasel-js/devtools`'s page side; `/protocol` declares their shape and loads neither React nor core.

The panel that shows these traces, and the protocol that serves them, are
[§14.1](01-devtools.md). The dispatcher that writes the dispatch trace, and its `explain` and
`resolveOnly`, are [§5.6](../05-input/06-the-dispatcher.md); the ranking a record describes is bindings,
[§5.5](../05-input/05-bindings.md). Client, world, and frame coordinates are
[§3.5](../03-the-scene/05-poses-and-frames.md) and the view, [§4.7](../04-drawing/07-the-view.md). History on a
scene is [§3.13](../03-the-scene/13-history-on-a-scene.md). Recording input to replay it, which is not a trace, is
[§9.9](../09-data-in-and-out/09-recorded-input.md). The guide teaches devtools in
[Chapter 50](../../50-devtools-debugging-and-tests.md).

## The three rings

| Ring | Entry | Made by | A reader gets it from |
|---|---|---|---|
| Dispatch trace | `TraceLogEntry` | `useGestureDispatcher`, one per hook unless its `trace` option names one | The `dispatchTrace` dep: `deps.get('dispatchTrace')` |
| Coordinate trace | `CoordTraceEntry` | The `inspection` dep, on the first `coords()` call | `deps.get('inspection')?.coords()` |
| History steps | `DevtoolsHistoryRecord` | Devtools' root over a canvas, one per scene | `DevtoolsRootSource.history`, read with the `get-history` request |

**What records only while someone reads.** All three are `createTraceRing`'s default: in a development build
(`isDev()` from `@weasel-js/registry`, true unless `process.env.NODE_ENV` is `'production'`) they keep every entry;
in a production build they keep nothing until a `watch()` is held. Devtools holds one on each ring of a root it
follows and releases it on unfollow. Three more things wait for a reader whatever the build:

- **The coordinate trace is not made until asked for.** A canvas nothing inspects keeps no ring and pays nothing
  per conversion.
- **The live prediction is built when read.** The dispatch trace holds a function for what a press at the pointer
  would do and runs it only on `live()`.
- **History steps are recorded only on a canvas that took the `devtools` contribution.** Nothing else observes the
  history into a ring.

## Trace rings

```ts
function createTraceRing<T>(limit = 200, dev = isDev()): TraceRing<T>
```

Keeps the last `limit` entries pushed. Throws a `RangeError` for a `limit` that is not a finite number of zero or
more. A ring with `limit` 0 never records, so a caller checking `recording()` builds no entry for it and no
listener hears one.

| `TraceRing<T>` member | Meaning |
|---|---|
| `recording()` | Whether a push now keeps its entry: `limit > 0`, and a dev ring or one with a watcher. A caller that builds an entry checks it first. |
| `push(entry)` | Keeps `entry` if recording, dropping the oldest past `limit`, and tells subscribers. Otherwise does nothing. |
| `since(cursor)` | `{ entries, cursor }`: the entries pushed after `cursor`, oldest first, and the cursor to pass next. Start from 0. |
| `watch()` | Turns recording on until the returned release is called. Watches count, so recording stops when the last is released. A release called twice counts once. |
| `subscribe(listener)` | Hears each kept push. Returns the unsubscribe. |

**A cursor counts every entry ever kept**, not positions in the buffer. `since` skips entries the buffer has
dropped, so a reader that falls more than `limit` entries behind loses the gap, and nothing in the answer says so.

## The dispatch trace

```ts
interface DispatchTrace extends TraceRing<TraceLogEntry> {
  recordModeSwitch(mode: string, from: string | null, to: string | null, detail?: string): void;
  setLive(explain: (() => DispatchRecord) | null): void;
  live(): DispatchRecord | null;
}
type TraceLogEntry = DispatchRecord | ModeSwitchLogEntry;
function createDispatchTrace(limit?: number, dev?: boolean): DispatchTrace
```

`createDispatchTrace` takes `createTraceRing`'s defaults. `useGestureDispatcher` makes one when its `trace` option
is absent, hands it to every dispatcher it drives through
`DispatcherContext.trace`, and publishes it as the `dispatchTrace` dep. `<SceneCanvas>` passes none, so each canvas
has its own. A `DispatcherContext` with no `trace` records nothing.

### What gets a record

The dispatcher checks `recording()` once per input and builds a record only when it is true.

| Input | Recorded |
|---|---|
| An input no gesture in flight takes: a press, a click, a key, a wheel, a pinch | One `DispatchRecord` after routing settles, `predicted: false`, holding every pass an open keymap made ([§5.11](../05-input/11-keymaps.md)), the keymap's own pass first. |
| An input an open keymap settled without walking any binding (Escape closing it, a taken keystroke) | One record of the keymap's candidates with `ranked` empty, so none is shown firing. |
| A drag whose handle passed it on ([§5.7](../05-input/07-ongoing-actions.md)) | One more record, for the press re-walked: the actions that passed it show as `empty-handle`. |
| A move, release, or key release that continues a gesture in flight | Nothing. |
| A hover | Nothing: one arrives per mouse event. |
| A mode switch | A `ModeSwitchLogEntry`, through `recordModeSwitch`. |

`Dispatcher.explain` builds the same record without pushing it, with `predicted: true`.

### `ModeSwitchLogEntry`

A kit state change that is not an input but explains why a later input was or was not handled.

| Field | Shape |
|---|---|
| `kind` | `'mode'` |
| `ts` | `Date.now()` when recorded |
| `mode` | The mode's logical name |
| `from`, `to` | `string | null` |
| `detail` | Free-form context, present only when given |

A dep that changes a mode reads the trace from the registry and records it. The kit's one caller is the
`editAnchors` dep: entering or leaving the path being edited records `'editAnchors.editingId'`, from the old id to
the new (`null` for none), with `detail` `'enter'` or `'exit'`.

### `DispatchRecord`

Plain data with no functions or live objects, so it can sit in a ring, cross a transport, or be written by hand as
a fixture.

| Field | Shape |
|---|---|
| `kind` | `'dispatch'` |
| `ts` | `Date.now()` when built |
| `input` | `DispatchRecordInput`, below |
| `matched` | Every `RecordCandidate` whose spec matched, in matcher order, the ones a filter then dropped included |
| `dropped` | `DroppedCandidate[]`: what the claim and eligibility filters removed |
| `ranked` | `RankedCandidate[]`: the walked survivors, best first |
| `predicted` | `true` when nothing was invoked: the record answers "what would happen" |
| `fired` | The id of the action that fired (or would), else `null` |
| `outcome` | `'handled' | 'unhandled'` |

| `DispatchRecordInput` | Shape |
|---|---|
| `eventKind` | `InputEvent.kind`: `'key'`, `'pointerdown'`, `'wheel'`, and the rest |
| `key` | The key id, for `key` and `keyHeld` events only |
| `modifiers` | `{ alt, ctrl, meta, shift }`, each a boolean |
| `viewId` | The view the input was routed to; `null` for the surface's own camera |
| `world` | `{ x, y }`, for an event that carries a world point |
| `mode` | The active mode id, when the host supplies a rule context |

| `RecordCandidate` | Shape |
|---|---|
| `actionId` | The bound action |
| `routes` | The binding's spec in route grammar, one string per arg alternative ([§5.1](../05-input/01-gestures.md)) |
| `scope` | Its `BindingScope`, the tier it sits in |
| `ownerId` | The tool or contribution that declared it; `null` for an action's own binding |
| `namesView` | Whether the binding's `views` names the routed view |
| `specificity` | `[target, mods, phase, exact]`, as `specificity(spec)` gives it |
| `eligible` | The action's `eligible` rule as text, when it declares one |

One candidate object stands for one match throughout a record, so the same `RecordCandidate` can appear in
`matched` and again in `dropped` or `ranked`, and in both when the claim that barred it was then passed on: its `pass`
in `ranked` is then an `-unclaimed` one.

| `DroppedCandidate` | Meaning |
|---|---|
| `{ candidate, filter: 'claim', owner? }` | An exclusive claim on the input barred a binding that does not read the claim's affordance. `owner` names the claimant when known. |
| `{ candidate, filter: 'ineligible', rule }` | The action's `eligible` rule does not hold; `rule` is it as text. |

A `RankedCandidate` is `{ candidate, placedBy, walk }`. `placedBy` says which ranking step put it below the one
before it, in the order the steps are compared:

| `PlacedBy.step` | The one above it… |
|---|---|
| `'first'` | (none: this is the top candidate) |
| `'view'` | names the routed view; this one does not |
| `'tier'` | sits in a higher scope tier |
| `'specificity'` | is more specific in `part`, a `SpecificityPart`: `'target'`, `'mods'`, `'phase'`, or `'exact'` |
| `'context'` | is gated by an `eligible` rule that holds, and this one is not |
| `'order'` | ties on everything and was registered first |

`walk` says what the walk down the ranking did with it:

| `WalkStep.kind` | Meaning |
|---|---|
| `'fired'` | It ran. |
| `'would-fire'` | Predicted records only: it would run. Nothing was started, so an ongoing action may still decline at `start()`. |
| `'declined'` | `enabled()` returned `reason`. |
| `'empty-handle'` | An ongoing action's `start()` returned an empty handle, or an immediate one's `run()` returned `'pass'`. |
| `'wrong-stage'` | The action does not run at this stage of a carry; passed over. |
| `'misbound'` | An ongoing action bound to a hover; passed over. |
| `'duplicate'` | Its action was already tried higher up with the same params. |
| `'no-such-action'` | Its action id resolves to nothing. |
| `'not-asked'` | Below the winner; never asked. |
| `'outranked'` | Below the winner, asked anyway under `evaluateShadowed`, and it passed. |

`ranked` holds only the candidates the walk reached, plus those it marked below the winner; the walk itself, and
what `evaluateShadowed` changes, are [§5.6](../05-input/06-the-dispatcher.md#prediction).

### Predicting a press at the pointer

While the pointer rests on a canvas with nothing in flight, the dispatcher's hover-cursor pump (on with the
`pointer` or `hover` channel) builds the press a click there would make: a `pointerdown` at the pointer's world
point, with its modifiers and what is under it (affordance, body target, and body kind). If the trace is recording,
it offers `() => dispatcher.explain(press, ctx)` through `setLive`. `live()` runs that function on each read and
returns a fresh `predicted: true` record, or `null` when nothing is offered.

The offer is withdrawn (`setLive(null)`) when the pointer leaves the canvas and while any pointer is held or a
gesture is in flight, when the cursor belongs to the in-flight action. A prediction carries the limits of
`explain`: it cannot see an ongoing action that would decline at `start()`, and a wheel a handle in flight would
take is predicted from the bindings alone.

### The fallthrough diagram

Devtools draws one `DispatchRecord` top to bottom, as the detail of a row in its Dispatch tab's trace table. The
component, `FallthroughDiagram`, is internal to `@weasel-js/devtools` and not exported.

| Stage | Shows |
|---|---|
| Input | `eventKind`, the key, the modifiers (or "none"), the view when not the root, the mode when given, and a "predicted" badge on a predicted record |
| Matched | Every `matched` candidate: action, routes, owner (`action` for an action's own binding), and tier |
| Claim | The `dropped` entries with `filter: 'claim'`, naming the claim's owner when known, or "dropped nothing" |
| Eligibility | The `dropped` entries with `filter: 'ineligible'` and the rule that does not hold, or "dropped nothing" |
| Ranked | Each `ranked` entry, highest first: its place, action, `placedBy` step (with the specificity part), walk step (with a decline's reason), tier, specificity tuple, rule, and routes |

A record with nothing matched shows "Nothing matched this input." instead of the stages. The winner's row, the one
whose walk is `fired` or `would-fire` (for a predicted hover, each that would run), carries `data-winner` and `aria-current`; the diagram's root carries
`data-outcome` and, when predicted, `data-predicted`.

## The coordinate trace

One `CoordTraceEntry` per call of the `clientToWorld` a `<SceneCanvas>` hands its gesture dispatcher, so a cursor
position can be reconciled with the world point it became.

| `CoordTraceEntry` | Shape |
|---|---|
| `ts` | `Date.now()` when recorded |
| `clientX`, `clientY` | The client point converted, in CSS pixels |
| `rect` | `{ left, top, width, height }`: the canvas's content box the conversion measured, in client pixels, its size scaled by any CSS transform; `null` on a fallback |
| `view` | `{ x, y, scaleX, scaleY }`: the canvas's view at the conversion ([§4.7](../04-drawing/07-the-view.md)); `null` on a fallback |
| `world` | `{ x, y }`: the world point returned, after any clamp an edge-panning drag applies |
| `fallback` | `true` when the canvas element or its view was not available |

When the canvas's handle is not yet mounted, the conversion returns the client point unchanged as the world point,
and the entry is a fallback. The ring is the inspection's for the canvas's life once made: the first
`CanvasInspection.coords()` call creates it with `createTraceRing`'s defaults, and every later call returns the same
ring.

`CanvasInspection` is what a canvas tells a plug-in that inspects it: its label, tools, contributions, routing
kinds, actions and dep registries, debug flags, test probes, and this ring. `<SceneCanvas>` sources it as the
`inspection` dep; its other members are [§14.1](01-devtools.md).

## History steps

A history reports each change to its stacks through `History.observe(listener)`, after the stacks change and
before `subscribe`'s listeners run; a step that changed nothing reports nothing
([§2.4](../02-foundations/04-history.md)). Devtools' root over a canvas observes the canvas's scene history and
pushes one `DevtoolsHistoryRecord` per step while its ring is recording. A swapped scene gets a fresh ring, so one
scene's steps never sit beside another's position.

| `HistoryStep.kind` | What changed; `entries` holds |
|---|---|
| `'push'` | An entry was added (`applyOps`, `apply`, `recordEntry`, a journal's commit); the new entry |
| `'coalesce'` | A push merged into the top entry; that entry, its `applied` the ops brought |
| `'undo'`, `'redo'`, `'goto'` | The entries walked across, in walk order. A `goto` that threw and walked back lists both walks. |
| `'branch'` | `switchBranch` made another future the redo stack; its entries, next redo first |
| `'prune'` | The undo entries evicted, oldest first |
| `'drop'` | The redo entries `dropRedo` took, or the kept entries `dropBranch` evicted |
| `'clear'`, `'restore'` | The stacks were replaced wholesale; none |

| `DevtoolsHistoryRecord` | Shape |
|---|---|
| `ts` | `Date.now()` when recorded |
| `step` | The `HistoryStep.kind` |
| `entries` | `{ id, label, opCount, ops }[]`: the first 50 entries the step touched, `id` as a string, each with its first 50 forward ops |
| `entryCount`, `opCount` | How many entries the step touched, and forward ops among them, before the cut |
| `position` | `{ index, total }` after the step: `undoDepth()`, and `undoDepth() + redoDepth()` |

| `DevtoolsHistoryOp` | Shape |
|---|---|
| `kind` | The op's registered name, `'kit:setPose'` and the like; `'?'` for an op with none |
| `targets` | The node ids its args address (`touchedIdsOf`) |
| `summary` | Its args serialized to depth 4, cutting any array, map, set, or object past 20 entries and any string past 200 UTF-16 units |

The ops recorded are each entry's forward ops, what a redo would apply, not the step's `applied` ops, so an undo's
record shows the ops it reversed. A `get-history` read returns a `DevtoolsHistorySlice`: the records after its
cursor, the next cursor, and where the scene's own stack stands now (`index`, `total`, `canUndo`, `canRedo`), with
every entry's `id` and `label` when asked.

## Read from

`packages/routing/src/interactions/dispatcher/` (`dispatchTrace.ts`, `dispatchRecord.ts`, `buildDispatchRecord.ts`,
`dispatcher.ts`, `dispatcherApi.ts`, `predict.ts`, `handOff.ts`, `gestureDispatcherOptions.ts`,
`useGestureDispatcher.tsx`, `underPointer.ts`, `channels/hoverCursor.ts`), `packages/routing/src/index.ts`,
`packages/registry/src/signals/isDev.ts`, `packages/core/src/canvas/SceneCanvas/coordTrace.ts`,
`packages/core/src/canvas/SceneCanvas/useSceneGestureDispatcher.ts`, `packages/core/src/canvas/SceneCanvas/useEdgePan.ts`,
`packages/core/src/canvas/deps/inspection.ts`, `packages/core/src/canvas/deps/editAnchors.ts`,
`packages/core/src/import-shims/routing.ts`, `packages/core/src/barrel/routing.ts`, `packages/core/src/barrel/canvas.ts`,
`packages/history/src/historyTypes.ts`, and from `packages/devtools/src/`: `views/FallthroughDiagram.tsx`,
`views/TraceTable.tsx`, `page/attach.ts`, `page/history.ts`, `page/notices.ts`, `page/protocol.ts`, `page/root.ts`,
`hook.ts`, `index.ts`, and `trace.ts` (2026-12-13).

Not yet covered here, and still to be read from the source: the `describe` argument `rank` takes when a trace
records, and what it costs a dispatch; devtools' `followRing`, which keeps a watch across a republished
`dispatchTrace` dep; and the trace table's `DecisionPath` summary of a record.
