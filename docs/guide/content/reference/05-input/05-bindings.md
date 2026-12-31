---
packages: [routing, core]
---

# 5.5 Bindings

A **binding** joins a gesture to an action: "this drag runs `insert`", "Mod+Z runs `undo`". It is a plain object,
a `GestureBinding` (`{ spec, actionId, opts? }`): a gesture spec ([§5.1](01-gestures.md)), the id of the action
it runs ([§5.3](03-actions.md)), and options that say where it is live and what it hands the action. A binding
has no runtime of its own. Tools, contributions, keymaps, and actions declare arrays of them, and the dispatcher
gathers the live ones for each input, matches them, ranks the matches, and runs the winner.

The binding types and every function on this page come from `@weasel-js/routing`'s root, which needs no React.
The registry that holds binding overrides is the `ActionsRegistry` behind `<ActionsProvider>`, and the dev-time
conflict check runs inside `useContributions`; both are in `@weasel-js/routing/react` (React is routing's
optional peer, `>=18`). `@weasel-js/core` re-exports from its root `GestureBinding`, `BindingOf`, `BoundGesture`,
`BindingSource`, `BindingOptions`, `bindAction`, `bindingOptionsOf`, `actionBindings`, `resolveParams`,
`BETWEEN_GESTURES`, `bindingId`, `resolveBindingOverrides`, `BindingOverrides`, `ResolvedBindingOverrides`,
`roleMods`, `roleReader`, `keysHeld`, `ScopedBinding`, `BindingScope`, `scopeBindings`, `assembleEntries`,
`liveScope`, `ActionTuning`, `TunedBinding`, `ActionTunings`, `ActionsProp`, and `ActionEntry`, and the override
sugar `bindingSpec`, `key`, `held`, `keySpecRoute`, and `unbound` from `@weasel-js/gestures`. Core's
`/routing` subpath carries `buildRouteRegistry`, `findConflicts`, `reportRouteConflicts`, `RegistryEntry`, and
`Conflict`; `findScopedConflicts`, `overriddenBindings`, and the named target predicates are routing's only.
The `<SceneCanvas>` props `tune`, `bindingOverrides`, and `actions` are core's and need React.

The gesture spec a binding holds is [§5.1](01-gestures.md); how one is matched against an event and ranked by
`specificity`, [§5.2](02-recognizing-and-matching.md). An action's `defaultBinding` as a descriptor field is
[§5.3](03-actions.md). The deps an action reads are [§5.4](04-deps-dependencies.md). The dispatcher, and the full
ranking of the bindings that match one input, is [§5.6](06-the-dispatcher.md); ongoing actions,
[§5.7](07-ongoing-actions.md); behaviors, [§5.8](08-behaviors.md); keys,
[§5.9](09-keys.md); keymaps, [§5.11](11-keymaps.md); tools,
[§5.12](12-tools.md); contributions, [§5.13](13-contributions.md). Bindings
scoped to a view are also described from the view's side in
[§4.8](../04-drawing/08-views-within-a-canvas-and-parallax.md#bindings-scoped-to-a-view). The guide teaches
bindings in [Chapter 13](../../13-bindings-and-the-dispatcher.md).

## A binding

| Type | Shape | Used for |
|---|---|---|
| `BindingOf<Id, P>` | `{ spec: GestureSpec; actionId: Id; opts?: BindingOptions<P> }` | One binding to the action `Id`, its params typed `P`. |
| `GestureBinding` | A union of `BindingOf` | What a tool's, a contribution's, and a keymap's `bindings` hold, and what the dispatcher matches. |
| `BoundGesture<P>` | `GestureSpec | { spec; opts?: BindingOptions<P> }` | One entry of an action's `defaultBinding`. It has no `actionId`: the action is its owner. |
| `BindingSource` | `{ id; defaultBinding?: GestureSpec | BoundGesture[] }` | The part of an `Action` that `actionBindings` reads. |
| `ScopedBinding` | `{ binding: GestureBinding; scope: BindingScope; ownerId: string | null }` | A live binding tagged with its tier and owner, ready to match. `ownerId` is `null` for an action's own. |
| `BindingScope` | `'ambient' | 'active' | 'hotkey'` | The tier a binding matches at; a held hotkey beats the active tool, which beats ambient bindings. |

**`GestureBinding` types params by the action id.** For an id merged into `ActionParamSchema`, `opts.params` is
that id's entry, whole, required keys included. A `dynamicActionId(id)` takes any record, unchecked. Any other
id takes no params (`NoParams`). The schema and those helpers are [§5.3](03-actions.md#defining-one).

| Function | Returns |
|---|---|
| `bindAction(spec, actionId, opts?)` | A `GestureBinding`, its params typed as `trigger`'s are (`InvokeParams<Id>`): for an id a literal binding cannot name on its own, such as a template-literal id or one a generic function was handed. |
| `bindingOptionsOf(binding)` | `binding.opts` as routing reads it, params an open record, whichever action it names. |
| `actionBindings(action)` | The action's `defaultBinding` flattened into bindings, each with `actionId: dynamicActionId(action.id)`. A lone spec becomes one binding; an entry with a top-level `kind` is a bare spec, any other an `{ spec, opts }`. `[]` with no `defaultBinding`. |

## Options

`BindingOptions<P>` is the `opts` of a binding. Every field is optional.

| Field | Shape | Default | Meaning |
|---|---|---|---|
| `id` | `string` | `<owner>#<n>` or `<action>@<n>` | The id a binding override names it by ("Binding ids", below). |
| `params` | `P | (() => P)` | none | Params handed to the action. A thunk is called each time they are needed. |
| `behaviors` | `unknown[]` | none | Gesture behaviors the action's own invoker runs ([§5.8](08-behaviors.md)). Routing carries the array and never reads an element. |
| `views` | `readonly (string | null)[]` | every view | The views the binding is live in, by id; `null` is the surface's own camera. |
| `yields` | `boolean` | `false` | Declared ahead of another binding on the same input on purpose; tells the conflict check the order is the design. |
| `over` | `boolean` | `false` | A key binding live while the pointer is over this surface, whichever canvas holds the keys, and only then. |
| `inFields` | `boolean` | `false` | A key binding also live while focus is in a text field. |
| `roles` | `RoleRebinds` | the action's and tunings' | Keys for some of the action's `modifierRoles`, by role id. |
| `dragThresholdPx` | `number` | the invoker's `dragThresholdPx` | CSS pixels a drag travels before this binding's ongoing action starts. |

Rules that bite:

- **What the action receives.** An immediate action's `run` gets the resolved `params` as its second argument,
  laid over what the event brought (`ImmediateParams`, [§5.3](03-actions.md#invocationctx)), the binding's
  winning a clash. An ongoing action's `start(ctx, opts)` gets the whole `BindingOptions`, a `params` thunk
  still a thunk.
- **`params` thunks are read late.** `resolveParams(params)` returns `undefined` for absent params, calls a thunk,
  and returns a plain value as it is. A tool closes a thunk over refs that change mid-gesture (polygon's sides,
  adjusted by ArrowUp during the drag); an ongoing action that wants the latest values at commit calls
  `resolveParams(opts?.params)` again in `onEnd`. The dispatcher leaves a thunk unread on any candidate ranked
  below a winner, since it may read state the winner has changed.
- **Params name a variant.** Two bindings of one action with equal params run it as the same variant, and the
  dispatcher asks each variant's gate at most once per input: a second binding with the same params is skipped
  as a duplicate. Params compare by structure where they are plain objects and arrays, and by identity
  otherwise (a `Date`, a `Map`, a model object).
- **`views`.** A binding is not live in a view its `views` omits. A binding naming the view the input landed in
  outranks every binding that does not, whatever their tiers: this is the first step of the ranking
  ([§5.6](06-the-dispatcher.md)). Without it a drag bound inside a minimap view loses to the
  active tool's marquee.
- **`over` and `inFields` decide which key bindings a key reaches.** Without `over`, a key binding is live while
  its surface holds the keys; with it, while the pointer is over the surface. A held key follows the pointer:
  one already down when the pointer arrives presses the binding, and leaving releases it. In a text field only
  bindings declaring `inFields` hear a key, and only a chord with Ctrl or Cmd held, or F1 to F24, reaches one,
  since any other key is typing.
- **`dragThresholdPx`** applies only to a drag, never to a `pointerDown` binding, and only when above 0; the binding's value wins over the
  invoker's.
- **`yields`** changes nothing about dispatch: the dispatcher walks on past any action whose `enabled()`
  declines. It only excuses the pair in the conflict check ("Collisions", below).

### Modifier roles

A binding's `mods` are matched once, at the press; a **modifier role** is a modifier an ongoing action reads
while it runs, named for what it does (`handle.holdAngle`). The action declares its roles and their keys
(`Action.modifierRoles`, [§5.3](03-actions.md#the-descriptor)); a tuning's `roles` moves some of them, and a
binding's `opts.roles` is laid over both.

| Name | Shape or signature | Meaning |
|---|---|---|
| `RoleKeys` | `readonly ModifierKey[]` | Any one held holds the role; `'mod'` is Cmd on Apple platforms and Ctrl elsewhere; an empty list never holds it. |
| `ModifierRole` | `{ label; keys: RoleKeys }` | One role and its default keys. |
| `ModifierRoles` | `Readonly<Record<string, ModifierRole>>` | An action's roles by id. |
| `RoleRebinds` | `Readonly<Record<string, RoleKeys>>` | New keys for some roles, by id. A rebind naming a role the action does not declare is dropped. |
| `roleMods(roles)` | `ModSpec` | Every key of every role as `'optional'`, for a binding's `mods`; `'mod'` makes both Meta and Ctrl optional. |
| `roleReader(roles)` | `(ctx, id) => boolean` | Reads a role from `ctx.roles`, falling back to the role's default keys where nothing resolved it (an invoker called directly). |
| `keysHeld(keys, modifiers, apple)` | `boolean` | Whether any of `keys` is held. |

**Write a role-reading binding's `mods` with `roleMods`.** The matcher forbids a modifier a spec leaves out, so
without it a drag begun with a role's key already down never reaches the action. When a tuning or `opts.roles`
moves a role, the dispatcher and the conflict check both widen the spec to let the new keys be held from the
press, wherever the spec let the declared keys be; a key the spec names, required or forbidden, keeps its
requirement.

### Target predicates

A binding's `target` is a field of its spec ([§5.1](01-gestures.md#targets)), not of its options. A
`{ kindOf }` target takes a `TargetPredicate`; routing's root names the ones the kit's actions share, so they
drop into a spec without a wrapper (`target: { kindOf: isAnchor }`).

| Predicate | Matches |
|---|---|
| `isBody` | Any node body, selected or not. |
| `isSelectedBody`, `isUnselectedBody` | A body in the selection; one not in it. |
| `isEmpty` | Empty canvas: no node under the pointer. |
| `isResizeHandle` | A corner or edge handle (`handle:*`). |
| `isRotateHandle` | The rotate handle (`rotate-handle`). |
| `isAnchor`, `isControlHandle`, `isAnchorOrControl` | A path anchor (`anchor:N`); a control (`controlIn:N`, `controlOut:N`); either. |
| `isSegment`, `isPoiseGrip`, `isFilletWidget` | The edited path's outline (`segment`); a curved segment's grip (`poise:N`); a fillet widget (`fillet:N`). |
| `isPathEditPart` | Any of the path-edit parts above. |

The body predicates are `BodyPredicate`s, reading the body class alone; the rest read the affordance hit.

## Where bindings come from

| Source | Declared as | Tier | Owner (`ownerId`) |
|---|---|---|---|
| An action | `Action.defaultBinding`, flattened by `actionBindings` | `'hotkey'` with `scope: 'hotkey'`, else `'ambient'` | `null` |
| A tuning | `ActionTuning.bindings` (`TunedBinding[]`), added after the action's own | as the action's | `null` |
| A tool | `ToolDef.bindings`, forwarded to `Tool.bindings` | `'active'` while focused, `'hotkey'` while held | the tool's id |
| A contribution | `Contribution.bindings` | from its `eligibility` (`liveScope`) | the entry's id |
| A keymap | `KeymapDef.bindings`, on the keymap entry `createKeymapContribution` builds | `'hotkey'` while it is the innermost open | the keymap's id |

**An action's bindings have no owner.** A phase atom on the `'&'` channel means "the owning tool"; an action has
none, so `register` and `tune` throw on one in an action's own or tuned bindings
(`validateActionDefaultBinding`), and one an override substitutes is dropped with a warning. Put such a binding
on the tool's `bindings`, or name the tool's channel (`'[rect:engaged]'`).

**A tuning's bindings** are `TunedBinding<P>`: a spec, or `{ spec, opts }` whose `params` may be a thunk. One
already in the action's own list (the same object) is not added twice.

**A contribution's tier** comes from `liveScope(id, eligibility, state)`: `null` when the active mode bars one
of its `capabilities`; a keymap at `'hotkey'` only while it is the one open; `'hotkey'` while its id is held;
`'active'` while `focus` and focused; `'ambient'` with `always`, or with `claimed` for input that hit one of its
own affordances. `scopeBindings(entries, state, overrides?)` tags every live entry's bindings with their tier,
overrides applied, in entry order; `assembleEntries(entries, inputs)` puts held entries first, newest hold
first, and returns the order and the `EligibilityState` that tiers them. Within one tier and one specificity,
that order decides which of two bindings wins.

**A keymap** contributes two entries: the keymap, whose bindings are live only while it is open, and its leader
entry, which registers the leader action `keymap.<id>` at `scope: 'hotkey'`. The leader's binding ids are
`keymapLeaderBindingId(id, index?)`: `keymap.<id>.leader`, then `keymap.<id>.leader#1` for a second key. A keymap
binding Escape with no required modifier throws, since Escape always closes a keymap.

**A held tool's key** is a binding of `tool.offhand` (`TOOL_OFFHAND_ID`); `buildToolOffhandBindings(specs)` makes
one per `{ toolId, key }`, phase `BETWEEN_GESTURES`, id `tool.offhand.<toolId>`, params `{ toolId }`
([§5.9](09-keys.md)).

**`BETWEEN_GESTURES`** is the phase that holds a binding off while any gesture is in flight on any channel
([§5.1](01-gestures.md)). The kit's document-editing keys carry it, so a key pressed mid-drag cannot change what
the drag is moving.

## Binding ids

A binding's id is what an override names it by. `bindingId(binding, ownerId, index)` returns `opts.id` when
declared; otherwise `<ownerId>#<index>` for an entry's binding, and `<actionId>@<index>` for an action's own
(`ownerId` `null`), so an entry and an action with one id never share a derived id.

**Declare an id on any binding a host may persist an override for.** A positional id moves when the defaults are
reordered. A binding a tuning adds has no positional id at all, since its position moves as tunings come and
go: only its `opts.id` names it. The kit's bindings declare ids written `<owner>.<role>`: `undo.key`,
`rect.drag`, `nudge.left.big`.

## Rebinding

Three things change a canvas's bindings, and each does one job.

| To | Use | Where |
|---|---|---|
| Replace or remove one binding | A binding override, by binding id | `<SceneCanvas bindingOverrides>`; `ActionsRegistry.overrideBindings(overrides)` |
| Add a binding beside an action's own | A tuning's `bindings` | `<SceneCanvas tune>`; `ActionsRegistry.tune(id, tuning)` |
| Replace, add, or mute a whole action | An `actions` entry | `<SceneCanvas actions>` |

### Binding overrides

`BindingOverrides` is `Readonly<Record<string, BindingOverrideInput>>`, keyed by binding id. A value is a route
string (`'[*:*] keyDown(=) +mod'`), a spec (`key('Mod+=')`, `held('Space')`), or `null` (`unbound()`) to unbind.
`bindingSpec(input)` reads one into a spec or `null`.

| Function | Returns |
|---|---|
| `resolveBindingOverrides(maps)` | `ResolvedBindingOverrides` (`ReadonlyMap<string, GestureSpec | null>`): the maps merged, a later map winning per id. A string that is not a route is skipped with a warning, once per id and input, and the binding stays as it was. |
| `overriddenBindings(bindings, ownerId, overrides?)` | The bindings `ownerId` declares, each under its override, unbound ones left out: what dispatch routes by. A `null` owner is an action's own. |

- **Overrides apply to the declared binding**, never to another override's result, so they do not chain. The
  override replaces the binding's spec and keeps its `actionId` and options.
- **Holders merge** from the root's scope down to this one: an inner scope's override beats an outer one's, and
  a later holder beats an earlier one in the same scope. `overrideBindings` returns a release, and
  `bindingOverrides()` returns every override in force from this scope.
- **The registry lays overrides over an action's own bindings**, each keeping its id, so the dispatcher, menus,
  the palette, and shortcut chips all show the rebound key. The dispatcher lays them over contributions'
  bindings, and a held entry's offhand key follows its override.
- **`<SceneCanvas bindingOverrides>`** holds the object on the canvas's registry for as long as it is the same
  object. Pass a stable one.

### Tunings

`<SceneCanvas tune>` (`ActionTunings`, keyed by action id) and `ActionsRegistry.tune` lay an `ActionTuning` on
whichever descriptor holds the id, a preset's or a tool's. Its `bindings` are added after the action's own
`defaultBinding`, and its `roles` move modifier roles. The rest of a tuning is [§5.3](03-actions.md#params-tunings-and-the-last-operation).

### The `actions` prop

`<SceneCanvas actions>` takes an `ActionsProp`: `null`, or a record of `ActionEntry` (`null`, `Partial<Action>`,
or `Action`) keyed by action id.

| Value | Effect |
|---|---|
| `actions={null}` | Mutes the canvas's defaults, the standard actions and the viewport's, whenever they register. A tool's or an entry's own actions stay live. |
| `actions[id] = null` | Mutes that id. |
| A partial entry, for an id already registered | Merged over the registered descriptor and registered over it; releasing it uncovers the original. Its `defaultBinding` replaces the action's bindings whole. |
| A full entry (`label` and `invoker`), for an id not registered | Registered beside the defaults. |

- **`null` mutes rather than unregisters.** The opt-out belongs to this canvas, so a sibling sharing the
  registry keeps the action, and this canvas's unmount gives it back.
- **The slot key is the id.** An entry's own `id` that differs is ignored, with a warning once.
- **Overrides are reapplied whenever the registry changes under them**, so an action registered later (a tool's,
  a contribution's, the viewport's after a config change) is still merged or muted.
- **A partial entry with nothing to merge onto warns** once the registry has stayed unchanged for 500 ms with the
  id still missing.

To change only a key, use a binding override; to add one, a tuning. An `actions` entry is for replacing the
descriptor.

## Collisions

Two bindings **collide** when they declare the same (phase, gesture, arg, target, modifiers) tuple at the same
rank, so declaration order alone picks which fires. The checks read bindings in the route grammar's terms through
the route registry (`buildRouteRegistry`, `RegistryEntry`, [§5.1](01-gestures.md)).

| Function | Returns |
|---|---|
| `findConflicts(entries)` | `Conflict[]` across one entry set, as if every entry were live at once, under the kit's `DEFAULT_MODES`. Over a whole tool registry it over-reports, since registry tools take turns in the active slot. |
| `findScopedConflicts(scopes)` | Only the reachable ones, where the dispatcher really does fall back on declaration order. |
| `reportRouteConflicts(scopes, warn?)` | `findScopedConflicts`, each conflict written to `warn` (default `console.warn`) as one line in the route grammar; returns them so a caller can dedupe. Warns, never throws. |

| `ToolScopes` field | Meaning |
|---|---|
| `registry` | Tools eligible for the active slot, as a list or keyed by id. |
| `ambient` | Always-on entries; every one is live at once. Keymaps ride here and are compared only with themselves. |
| `actions` | Registered actions; their `defaultBinding`s join the ambient tier, or the hotkey tier with `scope: 'hotkey'`. Read as given, since an `ActionsRegistry`'s `list()` has applied overrides already. |
| `modes` | Every mode the canvas can be in. Two gated actions conflict only when some mode lets both rules hold. Default: the kit's `DEFAULT_MODES`. |
| `overrides` | `ResolvedBindingOverrides` in force, applied to the entries' bindings. |

`findScopedConflicts` reports a tool colliding with itself; two ambient entries (two live only through `claimed`
meet only on an affordance both claim); two hotkey-capable tools, which can stack in either order; and a
hotkey-tier action over an active or ambient binding it outranks, flagged `shadows: true`, since the lower one
fires only when the action declines. A binding firing an action gated by an `eligible` rule is compared only
with other gated bindings of its tier, since it outranks every ungated one while its rule holds.

| `Conflict` field | Meaning |
|---|---|
| `phase` | `'initial'`, `'engaged'`, or `'any'`. |
| `phaseAtoms?` | The first binding's phase as written, channels included. |
| `gesture`, `arg`, `target`, `modifiers` | The tuple, in route-grammar terms. |
| `ownerIds` | Every entry that declared it, at least 2, in input order; one tool may appear twice. |
| `shadows?` | `true` when the first owner is a hotkey-tier action outranking the second, not a tie. |

Not reported:

- A broad target beside a narrow one (`click` beside `click` on `empty`): specificity orders them.
- Modifier requirements no one press meets at equal rank. An optional modifier against a forbidden one is
  reported, since both take the bare press.
- Two `{ kindOf }` predicate targets, unless they are the same function.
- Two actions whose `eligible` rules can never hold together in any of the modes.
- Two bindings whose `views` keep them from being live and equally ranked in one view.
- `hover` bindings: every live one runs, so none compete.
- Two bindings of one action with equal params that tie on one platform only (`mod` against `ctrl`).
- A pair whose earlier binding has `opts.yields`. A pair whose later binding yields is still reported, and of two
  hotkey-capable tools, only a pair where both yield is excused.

**In dev, `useContributions` runs `reportRouteConflicts`** over its entries, the registry's actions, its
overrides, and its modes, again whenever the registry changes, and stays quiet while nothing it compares has
changed. A binding that declines through `enabled()` so a lower one takes the input is reported unless it says
`yields: true`, since seeing that intent would mean running the action.

## Read from

`packages/routing/package.json`, `src/index.ts`, and `src/react.ts`; `packages/routing/src/interactions/actions/`:
`binding.ts`, `bindingOpts.ts`, `bindingOverrides.ts`, `betweenGestures.ts`, `modifierRoles.ts`, `tuning.ts`
(`TunedBinding`, `withBindings`), `registry.ts` (`overrideBindings`, `usesOwnerChannel`,
`validateActionDefaultBinding`), `ActionsProvider.tsx` (where overrides and tunings are applied),
`toolOffhand.ts`, and `invoker.ts` (the `start` signature); `packages/routing/src/interactions/dispatcher/`:
`ranking.ts`, `predicates.ts`, `walk.ts` (assembly, params reads, duplicate variants), `gestureRun.ts` (what
`start` is handed, `dragThresholdPx`), `matcher.ts` (`BindingScope`, `ScopedBinding`), and `dispatcherApi.ts`
(`KeyReach`); `packages/routing/src/contributions/assemble.ts`, `eligibility.ts`, `types.ts`, and
`useContributions.ts`; `packages/routing/src/tools/routeTypes.ts` and `defineTool.ts`;
`packages/routing/src/keymaps/createKeymapContribution.ts`; `packages/routing/src/tools/routing/index.ts` and
`reflection/`: `index.ts`, `conflicts.ts`, `conflictTies.ts`, `conflictKeys.ts`, `shadows.ts`, and `registry.ts`;
`packages/gestures/src/ui/keySugar.ts` (`bindingSpec`, `unbound`); `packages/core/src/canvas/SceneCanvas/SceneCanvas/`:
`actionProps.ts`, `useActionsPropResolver.ts`, `useActionTunings.ts`, and `useSceneStandardActions.ts`;
`packages/core/src/barrel/routing.ts`, `renderer.ts`, and `interactions.ts`; `packages/core/src/import-shims/routing.ts`
(2026-12-12).

Not yet covered here, and still to be read from the source: the conflict check's per-platform keying of `mod`
and key codes (`conflictKeys.ts`); `formatConflict`'s exact line format; `describeShortcuts` and `describeKeymap`,
which read bindings under overrides for display; and how a held entry's bindings are rewritten for its modifier
(`withHeldModifier`, `heldModifierFor`).
