---
packages: [routing, core, editing]
---

# 5.3 Actions

An **action** is a unit of user intent: delete the selection, zoom in, move what is under the pointer. It is a
static descriptor, an `Action`, held in an actions registry by its `id`, not a hook and not a handler on an
element. A gesture reaches it through a binding, and a button, a menu row, a palette, or app code reaches it by
id through the registry; either way it runs through its `invoker`, with the deps it names in `requires`.

The descriptor, its types, the invoker, and the functions that read an action (gates, entries, shortcuts,
settings, tunings) come from `@weasel-js/routing`, which needs no React. The registry's provider and hooks
(`ActionsProvider`, `useActionsRegistry`, `useAction`, `useCommand`, `useLastOperation`, `actionScopeOf`) come
from `@weasel-js/routing/react`; React is routing's optional peer (`>=18`). `@weasel-js/core` re-exports most of
both halves from its root, though not `actionScopeOf`, and adds the kit's view and history actions,
`useActionSet`, and `useNotices`.
`@weasel-js/editing` adds the editing actions and `useStandardActions`, and `@weasel-js/editing/engine` the
subset a host of any dimension registers. React is a required peer of core and editing.

Deps, what `requires` names, are [§5.4](04-deps-dependencies.md). A `defaultBinding` as a
binding, its options and overrides, is [§5.5](05-bindings.md); the gesture specs it holds are
[§5.1](01-gestures.md), and how an input is matched to one is [§5.2](02-recognizing-and-matching.md). The
dispatcher that ranks the bindings matching an input and runs the winner is
[§5.6](06-the-dispatcher.md). An ongoing action's `start` and the handle it returns are
[§5.7](07-ongoing-actions.md). Keys and held tools are [§5.9](09-keys.md); nested registries,
[§5.10](10-input-scopes.md); tools, [§5.12](12-tools.md); presets,
[§5.14](14-presets.md); capability rules for `eligible`,
[§5.19](19-modes-and-capabilities.md). The guide teaches actions in
[Chapter 9](../../09-actions.md).

## The descriptor

`Action` is `ActionDispatch & ActionPresentation`. Routing reads the first half to decide whether the action
runs and how; a palette, menu, or toolbar renders the second, and no part of it is read during dispatch.

| `ActionDispatch` field | Shape | Meaning |
|---|---|---|
| `id` | `string` | Required. Validated on `register` (see "Defining one"). |
| `defaultBinding` | `GestureSpec | BoundGesture[]` | The gestures that reach it. A `BoundGesture` is a bare spec or `{ spec, opts }`; `opts.params` is how two bindings of one action differ (`flip` on `x` and on `y`). [§5.5](05-bindings.md). |
| `requires` | `readonly DepName[]` | The deps the invoker and gates read, resolved per call into `ActionDeps`. |
| `invoker` | `Invoker` | How it runs. An action with none registers but never runs. |
| `scope` | `'hotkey'` | Its `defaultBinding` rides the hotkey tier and beats any active-tool binding on the same input. Default: ambient. |
| `eligible` | `Rule | Condition` | Declarative rule evaluated against the dispatcher's `RuleCtx`. Omitted: always eligible. |
| `enabled` | `(deps?, at?, carried?, params?, viewId?) => true | ActionUnavailable` | Whether it can run now. |
| `active` | `(deps?, params?) => boolean` | Whether it reads as pressed (bold on, snapping on). Omitted is "no pressed state", not "off". Never read during dispatch. |
| `preview` | `(deps, params?) => (() => void) | void` | Shows what a run would do and changes nothing; returns what takes it down. |
| `cursor` | `CursorSpec | (params) => CursorSpec | undefined` | Hover hint where a drag from here would route to this action. Read through `actionCursor(action, params)`. |
| `activeCursor` | `CursorSpec` | Cursor while this action's ongoing handle is in flight. |
| `modifierRoles` | `ModifierRoles` | Modifiers an ongoing action reads while it runs, by role id; resolved into `InvocationCtx.roles`, read with `roleReader`. |

| `ActionPresentation` field | Shape | Meaning |
|---|---|---|
| `label` | `string` | Required. |
| `description` | `string` | A sentence: tooltip, menu hint, palette hint. |
| `grade` | `Grade` | `'danger'` for one that destroys something; a surface draws it in that grade's color. |
| `icon` | `IconSpec` | By qualified name. |
| `group` | `string` | The one place it sits on a bar or in a menu. |
| `tags` | `readonly string[]` | Words it is also found by and gathered under. |
| `shortcut` | `string` | Display text in place of the keys its bindings name. |
| `variants` | `readonly ActionVariant[]` | One entry per set of params. |
| `settings` | `ActionSettings` | A form drawn in place of a bare trigger. Not combined with `variants`. |
| `params` | `PrefGroup | (params) => PrefGroup | null` | The params the invoker reads, as a form; makes a run eligible to be the last operation. |

`ActionVariant` is `{ key, label, params, icon?, description?, grade?, shortcut?, tags? }`. `key` is unique within
the action; every optional field falls back to the action's own, and `shortcut` then falls back to the bindings
whose `opts.params` match the variant's `params`. A variant carries its action's tags as well as its own.

`ActionSource` (`{ list(): readonly Action[] }`) is the whole of a registry the dispatcher reads.

## Timing

`Invoker` is one of two shapes, told apart by `timing`.

| Invoker | Members | Runs |
|---|---|---|
| `ImmediateInvoker<P>` | `timing: 'immediate'`, `run(deps, params?): void | 'pass'` | Once, to completion; an async side effect is not awaited. |
| `OngoingInvoker<P>` | `timing: 'ongoing'`, `start(ctx, opts?): OngoingHandle<P>`, `dragThresholdPx?` | Opens a phase the dispatcher pumps with `onMove` and ends with `onEnd(ctx, 'commit' | 'cancel')`. |

An immediate run has no `InvocationCtx`: its second argument carries the matched binding's `opts.params` over
what the event brought (`ImmediateParams`, below), or the caller's params from `trigger`, or nothing from a
palette, so a descriptor defaults to a sensible variant. An ongoing action gets the `InvocationCtx` on `start`
and each move; the handle, `dragThresholdPx`, previews, overlays, and `replay` are
[§5.7](07-ongoing-actions.md).

## `InvocationCtx`

What the dispatcher hands an ongoing invoker, typed by the params `P` it reads. Gesture-specific fields are present
only for their gesture kind.

| Field | Shape | Meaning |
|---|---|---|
| `world` | `WorldPoint` | The pointer in the space the dispatcher's client-to-world conversion maps into: world on a 2D canvas; the pane's screen point under a host with its own camera (kernel3d), whose deps cast the ray. |
| `screen?` | `Point2` | Client pixels. Absent on a keystroke, a UI-driven start, or a synthetic probe. |
| `modifiers` | `ModifierState` | Modifiers held for this event. |
| `deps` | `ActionDeps` | The deps on `start`. `onMove` and `onEnd` get an empty bag, so a handle commits through the deps `start` was given. |
| `drag?` | `{ start, current, delta, screenDelta?, affordance?, points? }` | World points and delta; `screenDelta` in the surface's CSS pixels, which any action moving the view must use. `affordance` is the `AffordanceHit` under the press. `points` (`DragSample[]`) exists on `onMove` and `onEnd` only: live and growing on a move, a snapshot on the end. |
| `wheel?` | `{ deltaX, deltaY, deltaZ }` | |
| `pinch?` | `{ scale, rotation }` | Multiplier and degrees since the previous sample. |
| `multiTouch?` | `{ centroid, spread, rotation, pinch? }` | `centroid` is view-local CSS pixels, neither `world` nor `screen`; `rotation` is degrees since the gesture began, clockwise, counting past a half turn. |
| `key?` | `{ key, repeat }` | |
| `carry?` | `{ type, value }` | A carry's payload, on every event of a `carry` binding's gesture. |
| `arrival?` | `{ items, via }` | What a drop or a paste brings, `via` saying which: `'drop'` or `'paste'`. |
| `viewId?` | `string | null` | The view the input landed in; `null` for the surface's own camera; absent with no surface. |
| `params?` | `Partial<P>` | Set only by `ActionsRegistry.begin`, on `start` even when begun with none. A gesture's params arrive in `start`'s `opts` instead (`BindingOptions.params`). |
| `roles?` | `Record<string, boolean>` | Which of the action's `modifierRoles` are held; absent for an action declaring none. |

`ImmediateParams` is what the dispatcher puts in an immediate run's `params`, under the binding's own params,
which win a clash: `world?` (a click's release), `press?` (a click's press, where geometry placed at a click
pins), `clientX?`, `clientY?`, `deltaX?`, `deltaY?`, `scale?`, `rotation?`, `affordance?`, `bodyTarget?`,
`bodyKind?`, `mods?`, `roles?`, `held?` (a hover's), `repeat?` (a key's autorepeat), `carry?`, `items?`,
`via?` (`'drop'` or `'paste'`), and `viewId?`. Each is present only on the events that carry it, and `run` reads
the bag as `Record<string, unknown>`, so cast it.

## Gates

An action is asked three things before it runs, in this order wherever it runs: whether its `eligible` rule holds,
whether `enabled` returns `true`, and, once running, whether it passes.

**`eligible`** is evaluated against the rule context. `eligibleNow(action, ruleCtx)` answers through a `ruleCtx`
dep; with no dep, or one answering `undefined`, every action is eligible. Prefer `capability:` rules over `mode:`
rules, since they hold for modes added later.

**`enabled`** returns `true`, an `ActionDisabledReason`, or any other string, which is display text shown as is.
Its contract: pure, fast (under 4 ms in dev), and it must not throw. Its arguments:

| Argument | Meaning |
|---|---|
| `deps` | The bag `run` would get. |
| `at` | The event's world point, when it has one, in the world of `viewId`. Palettes and keystrokes pass none; read absent as "anywhere". An action that applies only somewhere refuses other points, so the dispatcher falls through and the hover cursor shows only where it would act. |
| `carried` | `Carried`, `{ items, carry? }`: what a drop, a paste, or a carry brings. An OS drag still in flight has MIME types and no contents. |
| `params` | What a run would get: a variant's, a binding's `opts.params`, or `trigger`'s. |
| `viewId` | The view the event landed in. |

| `ActionDisabledReason` | Value |
|---|---|
| `SelectionRequired` | `'selection-required'` |
| `SceneEmpty` | `'scene-empty'` |
| `NotApplicable` | `'not-applicable'` |
| `Locked` | `'locked'`: a node it would move or remove is locked, or sits in a locked subtree. |
| `PredicateThrew` | `'predicate-threw'`: what a throw reads as. |

`checkEnabled(action, deps?, at?, params?, viewId?)` returns `ActionEnabledResult` (`{ enabled, reason? }`):
`{ enabled: true }` with no predicate, `PredicateThrew` on a throw with a dev warning once per action, and a dev
warning when one call takes over 4 ms. `checkActive(action, deps?, params?)` is `undefined` for an action with
no `active`, and `false` on a throw. The dispatcher skips a disabled action on a key as on a pointer and tries
the next matching binding. The palette evaluates `enabled` once when opened, not on later selection changes.

**Passing.** An immediate `run` that returns `'pass'` has looked at the event and found nothing to do (a scroll
already at the end of its range); the dispatcher walks on to the next matching binding as for a refused
`enabled`, and `trigger` returns `false`. A drag is handed on by an ongoing action returning `'pass'` from
`onMove` or an empty handle from `start` ([§5.7](07-ongoing-actions.md)). Hover prediction runs
`enabled` but never the invoker, so it still names an action that would pass.

## Defining one

`defineAction(action)` returns its argument typed as `Action & { id }`, with every member that reads params
(`invoker`, `enabled`, `active`, `preview`, `cursor`, `variants`, `defaultBinding`, `settings`, `params`)
typed by the id's entry in `ActionParamSchema`. Merge an entry in to type an action's params:

```ts
declare module '@weasel-js/routing' {
  interface ActionParamSchema { 'review.stamp': { size: number } }
}
const stamp = defineAction({
  id: 'review.stamp',
  label: 'Stamp',
  invoker: { timing: 'immediate', run: (deps, params) => stampAt(deps, params?.size ?? 1) },
});
```

Declare an entry as a type literal, not an interface, which has no index signature. Augment
`'@weasel-js/routing'` even when importing from core. An id chosen at runtime states its params instead:
`defineAction<string, RulerParams>({ id, … })`.

| Type or function | Meaning |
|---|---|
| `KnownActionId` | Every id merged into `ActionParamSchema`. |
| `ActionParamsOf<Id>` | The id's entry, or `Record<string, unknown>` for any other id. |
| `InvokeParams<Id>` | What an invocation may pass (`opts.params`, `trigger`, `begin`): the whole entry, required keys included; any record for a `DynamicActionId`; `NoParams` for an id the schema does not name. For a union of ids, the intersection of their entries (`EveryActionParams`). |
| `dynamicActionId(id)` | Marks an id held only at runtime as `DynamicActionId`, which takes any params, unchecked. |
| `ActionOf<Id, P>`, `ActionVariantOf<P>`, `ActionSettingsOf<P>` | The typed shapes `defineAction` takes. |

`register` calls `validateActionId(id)`, which throws on an empty id, one starting with a reserved sigil
(`! @ # $ % ^ & *`), and one equal to a phase keyword (`initial`, `engaged`), and
`validateActionDefaultBinding(action)`, which throws on a binding whose phase names the `'&'` channel: an action
has no owning tool for it to resolve to.

**Groups.** `group` is free-form. The kit's are named under short names in `@weasel-js/core/groups` (`anchors`,
`history`, `path`, `presentation`, `tool`, `viewport`) and in `@weasel-js/editing/groups`, which adds
`align`, `clipboard`, `distribute`, `edit`, `flip`, `insert`, `nudge`, `pathfinder`, `reorder`, `structure`,
and `swap`; `@weasel-js/path-tools/groups` names path-tools' own.

### `useCommand` { .react }

`useCommand(id, label, run, options?)` registers `run` as an immediate action on the nearest `<ActionsProvider>`
for the component's lifetime. `run` and the option functions may be new every render; the latest are read when
used. The action is replaced only when `id`, `label`, `icon`, `group`, `keys`, `tags`, `variants`, `shortcut`,
`description`, `grade`, or the settings' schema change by value, or `enabled`, `active`, `preview`, or
`settings` comes or goes.

| `CommandOptions<P>` | Shape |
|---|---|
| `enabled` | `(params?) => true | ActionUnavailable`, no deps |
| `active` | `(params?) => boolean` |
| `preview` | `(params?) => (() => void) | void` |
| `settings` | `CommandSettings<P>`: `ActionSettings` whose `read()` takes no deps |
| `keys` | `BoundGesture<P> | readonly BoundGesture<P>[]`, becoming `defaultBinding` |
| `shortcut`, `description`, `grade`, `icon`, `group`, `tags`, `variants` | As on the descriptor |

## The actions registry

`<ActionsProvider>` mounts a root `ActionsRegistry` and the menu host for its subtree, and mounts no input
listener: the dispatcher owns input. `useActionsRegistry()` returns the registry in scope or `null`.
`useAction(action)` registers for the component's lifetime and re-registers when the object's identity changes,
so memoize it; with no provider it does nothing and warns in dev. `<InputScope>` and `<Yoke>` mount nested
registries ([§5.10](10-input-scopes.md)). Every read starts at the active scope's node and walks
out toward the root.

**Registrants stack per id and scope.** Registering an id already held covers the earlier registrant, newest live;
releasing uncovers it. An id released and registered again in the same tick keeps its place in the order.

| `ActionsRegistry` member | Does |
|---|---|
| `register(action)` | Adds it; returns its release. Call from an effect: from a render body it pushes an entry per render. |
| `unregister(id)` | Drops every registrant of `id`: "should not exist". |
| `mute(id)` | Lists `id` as absent here and below, and `trigger` and `begin` refuse it, while it stays registered elsewhere: "not for me". Counted; returns a release. |
| `tune(id, tuning)` | Lays an `ActionTuning` on whichever descriptor is live for `id`, here and below. Returns a release. |
| `paramsOf(id, given?)` | The params an invocation from here starts with: every tuning's, `given` laid over them. |
| `overrideBindings(overrides)`, `bindingOverrides()` | Binding overrides, [§5.5](05-bindings.md). |
| `list()` | Every live, unmuted, tuned action from the active scope out to the root; a frozen array, cached until the tree changes. |
| `subscribe(listener)` | Called after any change to the tree; returns the unsubscribe. For `useSyncExternalStore`. |
| `trigger(id, params?)` | Runs an immediate action. Returns `false` for an unknown id, an ongoing action, a refused `eligible` or `enabled`, a `'pass'`, or a throw (logged). |
| `preview(id, params?)` | Shows the action's `preview` under the same gates; returns the take-down, safe to call twice. |
| `begin(id, params?)` | Starts an ongoing action driven by UI (a slider); returns `UiOngoingControl` (`update(params)`, `end(reason)`) or `null` with no dispatcher, an unknown or non-ongoing id, or a refused gate. |
| `setDispatcher(d)` | Wires a dispatcher for `begin`; returns a release. |
| `activate(opts?)`, `isActive()`, `holdsKeys()`, `dropKeys()` | Which scope chrome reaches and keys go to ([§5.9](09-keys.md)). |
| `reflection?`, `outer?` | The actions registered at this node itself, and the registry it sits in (`null` at a root). |

`ActionEntry` (`null`, `Partial<Action>`, or `Action`) and `ActionsProp` (`null` or `Record<string,
ActionEntry>`) type `<SceneCanvas actions>`: `null` at an id disables that default, and `null` for the prop
disables all of them. `actionScopeOf(registry)` returns an `ActionScope` (`depsOf(a)`, `eligibleNow(a)`), so chrome
listing actions asks each as `trigger` would; `null` for a registry that is not the kit's.

**Triggering.** `trigger`, `preview`, and `begin` resolve the action live at the active scope, build its deps from
there, and ask the `eligible` rule through the `ruleCtx` dep and then `enabled`: the gates a dispatched gesture
passes, without the dispatcher's ranking. `enabled` is asked at `params.world` and in `params.viewId` when the
params carry them. A palette entry for a variant is `trigger(action.id, variant.params)`; a tool key is
`trigger('tool.activate', { toolId })`.

## Entries, tags, shortcuts, and settings

| Function | Returns |
|---|---|
| `actionItems(action)` | The `ActionItem`s a bar, menu, or palette shows: one per variant (key `id:variant.key`), or the action itself (key `id`). None for an action with no invoker, and none for an ongoing one unless it carries `settings`. |
| `actionItemTitle(item)` | A palette title: a variant reads "Action: Variant" unless its label already holds the action's as whole words ("Zoom In"). |
| `actionsTagged(actions, tag)` | Actions carrying `tag` themselves or on any variant, drags included. |
| `taggedActionItems(actions, tag)` | Entries carrying `tag`; a variant without it is left out. |
| `matchActionItem(item, query)` | `QueryMatch | null`, by palette title or by tag. |
| `actionShortcuts(action, params?, kind?)` | `ActionShortcut[]` from the action's key bindings in declaration order, duplicates once. With `params`, only bindings that run with those values; with `kind`, only `'key'` or `'keyHeld'`. |
| `actionItemShortcuts(item)` | The item's `shortcut` text, else `actionShortcuts(item.action, item.params)`. |
| `keySpecShortcut(spec)` | The chip for one spec, or `undefined`: none for a non-key spec, nor for one requiring `ctrl` or `meta`. A modifier declared `'optional'` is left off. |
| `readActionSettings(action, deps)` | `ActionSettingsState` (`{ values, mixed? }`), `null` with no settings, empty values on a throw. |
| `actionSettingsParams(settings, path, value, base?)` | The params one field's change triggers the action with, merged into `base` (a variant's) by plain-object keys; `null` for none. |

`ActionSettings` is `{ schema: PrefGroup, read(deps), params?(path, value) }`. A bar or panel draws it as a
button opening the form, a menu as a submenu, a palette as a dialog. `read` is under `enabled`'s contract.
Default `params` nests the value at its path: `stroke.width` gives `{ stroke: { width } }`.

## Params, tunings, and the last operation

An action's `params` form is a `PrefGroup` from `@weasel-js/prefs-schema`, one leaf per param with its label,
range, step, and default; the same schema drawn on every surface is
[§12.4](../12-settings/04-one-schema-every-surface.md). A function form answers per run from the params resolved,
or `null` for a run with none to show.

**Tunings** change an action its host did not write, and apply to whichever descriptor holds the id
(`ActionsRegistry.tune`, `<SceneCanvas tune>`, `ActionTunings` keyed by id). `tuneAction(action, tunings)` applies
them by hand.

| `ActionTuning<P>` field | Meaning |
|---|---|
| `params` | `ActionParams<P>`: params, or a thunk read on every call, laid under whatever a binding or `trigger` passes. |
| `under` | Its params lie under every other tuning's, the last-operation panel's included. |
| `enabled` | Asked in place of the action's own `enabled`. |
| `bindings` | `TunedBinding<P>[]`, added after the action's own `defaultBinding`. |
| `roles` | `RoleRebinds`: keys for some of its `modifierRoles`. A binding's `opts.roles` is laid over these. |
| `keep(params)` | Told the leaves a last-operation change set, so a host store holds them. |
| `bindKeep()` | Binds the `keep` for one run as it is held; takes `keep`'s place for that run. |
| `form` | A form drawn beside the action's own `params`; the action's leaf of the same key wins. |

Tunings apply from the root's scope down to the active one, those marked `under` first; a later one's params lie
over an earlier one's, a plain-object group merged by its leaves.

**The last operation** is the latest run, in one actions tree, of an action that has a `params` form and committed
exactly one history entry: any immediate run, or a gesture whose handle has `replay`. It is kept at the tree's
root.

| Name | Shape |
|---|---|
| `LastOperation` | `{ id, label, schema, values }`: `label` is the form's name or the action's label; `values` holds one value per leaf, by path. |
| `LastOperationStore` | `get()`, `subscribe(listener)`, `adjust(patch): boolean`, `dismiss()`. |
| `lastOperationOf(registry)` | The tree's store, or `null` for a registry that is not the kit's. |
| `useLastOperationStore()` | The store in scope, or `null` outside an `<ActionsProvider>`. |
| `useLastOperation(store?)` | What the store holds, rerendering on change. |
| `SelectionSnapshotDep` | `{ take(): () => void }`, the `selectionSnapshot` dep that captures every selection for a rerun. |

`adjust(patch)` undoes the operation's entry, restores the selection it ran on, and runs it again with `patch` over
its values (a gesture through `replay`), so the history still holds one entry for it. It dismisses and returns
`false` when the history moved on, the action is gone or refuses, or the rerun throws, leaving the scene as it
was. Tunings with `keep` receive the leaves `patch` set; an action no tuning keeps holds the merged values as
session params under every tuning. The operation ends when anything else reaches the history, when the scope it
ran in unmounts, and, for one a gesture made, when the active tool changes.

## Refusals and notices

A **refusal** is a keystroke that reached a command which would not run. When a key, not an autorepeat, goes
unhandled and the first action its walk asked was refused by `enabled`, the keyboard channel notes a `Refusal`
(`{ action, reason }`). `subscribeRefusals(listener)` hears every one on the page and returns the unsubscribe;
a listener hears it a task later, and only if nothing on the page took the keystroke (`preventDefault`) by then.
No refusal is reported when any action the walk reached passed its gate. ui's `ToastRegion` is the kit's
listener.

`reportRefusal({ action, reason })` tells the same listeners at once, for a command whose `enabled` could not answer
because only running it finds where it lands: a paste, or a click that places a shape, into a full container. A
refusal's `action` is an `id` and a `label`.

A **notice** is an action telling the user something went wrong after it ran. `useNotices(notices)` (core,
React) publishes a `NoticesDep` (`warn(title, opts?)`, with `NoticeOptions` `id?` and `description?`; a later
notice with the same `id` replaces one) as the `notices` dep, and does nothing outside a
`<DepRegistryProvider>`. An action requiring `notices` calls `warnUser(notices, tag, title, opts?)`, which falls
back to `console.warn` under `tag` without one.

## Standard actions

`useStandardActions(opts)` (editing, React) publishes the standard deps and registers the kit-standard actions
into the surrounding `<ActionsProvider>` and `<DepRegistryProvider>`, typically `<SceneCanvas>`'s; it does
nothing when either is absent.

| `UseStandardActionsOptions` | Default | Meaning |
|---|---|---|
| `actions` | `KIT_STANDARD_ACTIONS` | The actions, in order; a preset's `actions` has this form. |
| `exclude` | none | Ids to leave unregistered so the consumer can bind its own; unknown ids are ignored. |
| `selection`, `operands`, `view`, `scene`, `history`, `activeTool` | the source beneath | `StandardDeps`, each published as a live source under its name. `operands` falls back to the `selection` dep, `activeTool` to the active-tool context. |

It is `useStandardDeps(deps)` plus `useActionSet(actions, exclude)` (core). `useActionSet` keys the set by its
actions' identities, so a fresh array of the same actions does not re-register, and holds `clipboard.pasteEvent`
back while `ingest` is registered in the same scope. `KIT_STANDARD_ACTIONS` is `BASELINE_ACTIONS`, then each kit
preset's actions in `FEATURE_PRESETS` order, then their tool-driven actions, each id once;
`KIT_STANDARD_ACTION_IDS` lists their ids and `FEATURE_ACTION_IDS` each preset's own. `ENGINE_STANDARD_ACTIONS`
(`@weasel-js/editing/engine`) is the subset that loads no 2D stack, for a host of any dimension.

Default bindings, where an action has one. "Mod" is Cmd on Apple platforms and Ctrl elsewhere. Every key binding
below except Escape's for `dispatch.cancelAll` and the view keys is live only between gestures (`BETWEEN_GESTURES`).

| Id | Default binding | Preset |
|---|---|---|
| `undo`, `redo` | Mod+Z; Mod+Shift+Z | baseline |
| `deselect` | Escape | `escape` |
| `dispatch.cancelAll` | Escape, while any tool is engaged | `escape` |
| `menu.context` | context-menu press; Shift+F10; the ContextMenu key | `contextMenu` |
| `selectAll` | Mod+A | `selectAll` |
| `duplicate`; `transformAgain` | Mod+Shift+D; Mod+D | `duplicate` |
| `delete` | Delete or Backspace | `delete` |
| `group`; `ungroup` | Mod+G; Mod+Shift+G | `group` |
| `nudge.up`, `nudge.down`, `nudge.left`, `nudge.right` | The arrow key; with Shift, `magnitude: 'big'` | `nudge` |
| `clipboard.copy`; `clipboard.cut` | Mod+C; Mod+X | `clipboard` |
| `clipboard.pasteEvent`; `ingest` | a `text/plain` paste; any drop or paste | `clipboard`; `ingest` |
| `flip` | Shift+H (`axis: 'x'`); Shift+V (`axis: 'y'`) | `flip` |
| `reorder.forward` | Mod+]; Mod+Shift+] or Mod+Alt+] (`distance: 'extreme'`) | `reorder` |
| `reorder.backward` | Mod+[, and its extremes as for forward | `reorder` |
| `move` | drag on a selected body | `move` |
| `viewport.touchZoom` | two-finger multitouch | `view` |
| `viewport.zoom` | Mod+wheel (`wheel: 'plain'` makes it a bare wheel); Ctrl+wheel; pinch; Mod+= or +; Mod+-; Mod+0; Mod+Alt+0 to fit | `<SceneCanvas viewport>` |
| `viewport.wheelPan`; `container.scroll` | wheel; Shift+wheel swaps the axis | `<SceneCanvas viewport>` |

No default binding, reached by a tool, a contribution, or the registry: `viewport.dragPan`, `clone`, `resize`,
`rotate`, `areaSelect`, `lassoSelect`, `clearSelection`, `insert`, `place`, `insert.rotate`,
`insert.reposition`, `clipboard.paste`, `swap`, the `align.*` and `distribute.*` actions, the
`pathfinder.*` actions, `setFill`, `setStroke`, `setFillOpacity`, `setStrokeOpacity`, `setStrokeWidth`, and
`setVertexColor`.

## Undo, redo, and tool switching are actions

Undo and redo are the actions `undo` and `redo` (`undoAction`, `redoAction`, core): immediate, `requires:
['history']`, in the `history` group, no `eligible` rule so every mode has them, and `enabled` answering
`NotApplicable` when the `history` dep cannot step. `BASELINE_ACTIONS` holds the two. Their binding ids are
`undo.key` and `redo.key`, so an override or a tuning rebinds them like any other. The history they step is
[§2.4](../02-foundations/04-history.md) and [§3.13](../03-the-scene/13-history-on-a-scene.md).

Switching tools is also actions: `tool.activate` (`TOOL_ACTIVATE_ID`) for a tool's key, `tool.offhand`
(`TOOL_OFFHAND_ID`) for a held tool, and `tool.resetToDefault`, Escape back to the default tool at the ambient
tier, last in Escape's order after canceling a gesture, leaving anchor editing, and clearing the selection. All
are [§5.9](09-keys.md).

## Read from

`packages/routing/package.json`, `README.md`, `src/index.ts`, and `src/react.ts`;
`packages/routing/src/interactions/actions/`: `action.ts`, `defineAction.ts`, `invoker.ts`, `registry.ts`,
`ActionsProvider.tsx`, `actionIds.ts`, `actionEnabled.ts`, `actionScope.ts`, `actionTags.ts`, `actionItems.ts`,
`actionSettings.ts`, `actionShortcuts.ts`, `refusal.ts`, `handleWith.ts`, `useCommand.ts`, `lastOperation.ts`,
`lastOperationStack.ts`, `lastOperationValues.ts`, `useLastOperation.ts`, `tuning.ts`, `tunedForm.ts`,
`buildDeps.ts`, `scopeOperationHost.ts`, `modifierRoles.ts`, and the `BindingSource` and `BoundGesture`
declarations in `binding.ts`; `packages/routing/src/interactions/dispatcher/surface/inputFacts.ts`, `ranking.ts`
(`eligibleNow`), `dispatcher.ts` (`firstRefusal`), and `channels/keyboard.ts` (the refusal call);
`packages/gestures/src/grammar/routeGrammar.ts` (reserved ids); `packages/core/src/index.ts`,
`src/barrel/routing.ts`, `outlines.ts`, `editingSeams.ts`, and `interactions.ts`;
`packages/core/src/import-shims/groups.ts`; `packages/core/src/interactions/actions/depTypes/useNotices.ts`,
`notices.ts`, `actionGroups.ts`, `useActionSet.ts`, and `defaults/` (`undoRedo.ts`, `cancelAll.ts`,
`contextMenu.ts`, `toolResetToDefault.ts`, `viewportZoom.ts`, `viewportWheelPan.ts`, `viewportDragPan.ts`,
`touchZoom.ts`, `containerScroll.ts`, `nudgeSteps.ts`); `packages/core/src/canvas/SceneCanvas/presets/` and
`useViewportActions.ts`; `packages/editing/package.json`, `src/useStandardActions.ts`, `namedPresets.ts`,
`engine.ts`, `engineStandardActions.ts`, `groups.ts`, `actionGroups.ts`, `presets/`, and the descriptors under
`src/actions/` for ids and default bindings (2026-12-12).

Not yet covered here, and still to be read from the source: `holdPreview` and `holdPreviewId`, an action holding
another's preview live; `overlaysOf`; `ActionsRegistry.preview`'s drawing through `showPreview`; the
`<SceneCanvas actions>` merge of a partial entry over a default; and each standard action's `requires` and
`eligible` rule.
