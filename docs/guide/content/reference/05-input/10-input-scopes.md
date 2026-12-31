---
packages: [routing, core]
---

# 5.10 Input scopes

An **input scope** is one canvas's input: an actions registry, a dep registry, and an active tool of its own,
hung on a tree shared with every other canvas under the same providers. What a canvas registers stays in its
scope, so one canvas never answers for another. Above the scopes sit two other kinds of tier. A **root** holds
what is app-wide. A **yoke** groups canvases that share input on purpose: the active tool, the gesture in
flight, and actions registered for all of them. A lookup starts at a scope and walks out toward the root; a read
made at a root or a yoke starts at the scope last used beneath it.

Everything on this page is React and comes from `@weasel-js/routing/react`: `<InputScope>`, `useYoke`,
`<Yoke>`, the root providers (`ActionsProvider`, `DepRegistryProvider`, `ActiveToolContextProvider`), and
`actionScopeOf`, with the types `InputScopeProps`, `YokeProps`, `ActionScope`, `ScopeNode`, `ScopeTree`,
`ActionsNode`, `DepNode`, and `ToolNode`. React is routing's optional peer (`>=18`); its root entry,
`@weasel-js/routing`, has `createDepRegistry` and `rankedDepRegistry`, which need no React. `@weasel-js/core`
re-exports from its root `InputScope`, `useYoke`, `Yoke`, `ActionsProvider`, and the active-tool and dep
providers, but not `actionScopeOf` or the node types; it adds `WeaselProvider`. React is a required peer of
core.

What an actions registry holds and runs is [§5.3](03-actions.md); a dep registry's stacking, ranks, and `below`
are [§5.4](04-deps-dependencies.md); the dispatcher that activates a scope is [§5.6](06-the-dispatcher.md); which
canvas gets a key is [§5.9](09-keys.md); keymaps are [§5.11](11-keymaps.md); tools and the active
tool are [§5.12](12-tools.md); history is the scene's
([§3.13](../03-the-scene/13-history-on-a-scene.md)); several views inside one canvas, which share its scope, are
[§4.8](../04-drawing/08-views-within-a-canvas-and-parallax.md).

## The scope tree

Each of the three registries is a tree of nodes, and every node extends `ScopeNode`. `<InputScope>`, `useYoke`,
and `<Yoke>` make or provide one node in each tree at once, an actions node, a dep node, and a tool node, with
activation carried across all three.

| Tier | Made by | `descends` | Owns a tool |
|---|---|---|---|
| Root | `<ActionsProvider>`, `<DepRegistryProvider>`, `<ActiveToolContextProvider>`, or an `<InputScope>` with nothing above it | `true` for a provider; `false` for an `<InputScope>` that is a root | Yes |
| Yoke | `useYoke()` | `true` | Yes |
| Scope | `<InputScope>`, which every `<SceneCanvas>` mounts | `false` | Only when it joins no yoke |

**`descends`** is whether a read made at the node answers from the active node beneath it. A root or a yoke reads
through its children, so chrome mounted at one reaches a canvas; a scope answers for itself, even with a scope
nested inside it.

| `ScopeNode` member | Does |
|---|---|
| `parent`, `descends` | Fixed at construction. |
| `tree` | The `ScopeTree` every node of one tree shares: `version`; `listeners`, an `Emitter`; and `activated`, its activated nodes, the latest last. |
| `changed()` | Bumps the tree's `version` and tells every listener in the tree. |
| `mount()` | Joins the parent's children, newest last, and returns the leave. Leaving takes the node out of the activation order. A root's `mount` does nothing. Double-leave safe. |
| `activate()` | Puts this node last in the tree's activation order. Calls `changed()` only when what the root resolves to moved. |
| `leaf()` | Where a lookup made here starts: the node last activated of those mounted beneath, or, where none has been, the newest child, level by level. A scope last activated answers even with scopes nested in it, and a yoke answers from within. A yoke with no canvas under it, yet or any longer, is passed over. |
| `start()` | `leaf()` for a node that descends; the node itself otherwise. |
| `isActive()` | Whether the node is on the path a read from the root takes. |
| `chain()` | The node, then each ancestor up to the root. |

A yoke counts as empty when it has no children, or every child is an empty yoke; a scope is never empty. A tree
with nothing ever activated resolves through the newest member at each level.

## `<InputScope>` { .react }

```ts
interface InputScopeProps { yoke?: Yoke; children: ReactNode }
```

| Prop | Default | Effect |
|---|---|---|
| `yoke` | none | The yoke this scope joins: its nodes hang under the yoke's, and it reads and writes the yoke's tool. Omitted, the scope sits under the registries in scope and keeps a tool of its own. |
| `children` | | Rendered with the scope's actions registry, dep registry, tool node, and menu host in context. |

- **It is the canvas's scope.** `<SceneCanvas>` wraps itself in `<InputScope yoke={props.yoke}>`, above its
  device profile, view registry, `ToolsScope`, and every hook of its own, so `useTools` and the dispatcher
  already read the canvas's tool and registries. A component in the canvas's `children` registers into this
  scope.
- **With nothing above it, it is a root.** It makes the menu host `<ActionsProvider>` would have, and its dep
  and tool nodes have no parent. A canvas needs no provider.
- **Only the kit's registries are parents.** The parent is the registry in scope only when it is one of the
  kit's (`actionsNodeOf`, `depNodeOf`). A hand-built `ActionsRegistry` or `DepRegistry` above a scope is not
  consulted from inside it.
- **Ranks start afresh.** Ranks order the sources of one scope, so an `<InputScope>` mounted under a `<DepRank>`
  provides its own dep registry unranked: a source registered inside it joins at 0 unless it names a rank
  ([§5.4](04-deps-dependencies.md)).
- **Its nodes are made once** per parent, `yoke`, and whether it owns a tool. Changing any of these builds a
  new set and a new registry in context.
- **Menus.** The scope provides its view of its tree's menu host: the tree's menus, with rows that resolve and
  run against this scope, as its registry's `trigger` does. When a menu host of another tree is already in
  scope, that one is kept ([§5.21](21-menus-on-a-canvas.md)).

## Yokes { .react }

```ts
function useYoke(): Yoke
function Yoke(props: { value: Yoke; children: ReactNode }): ReactElement
```

`useYoke()` makes a yoke under the registries in scope where it is called; it lives as long as the calling
component. Pass it to each canvas that joins (`<SceneCanvas yoke={yoke}>`, labkit's `CanvasStack yoke`), and
wrap anything else that should reach it in `<Yoke value={yoke}>`: a toolbar, a status bar. Members and
`<Yoke>` wrappers can sit anywhere in the tree; the yoke is placed by where `useYoke` was called, not by where
its members render.

`Yoke` is opaque: its `actions`, `deps`, and `tools` fields are `@internal`.

What members share:

| Shared | How |
|---|---|
| The active tool | The yoke owns the tool; a member scope owns none and reads and writes the yoke's. Every member's dispatcher reads that one value. |
| The gesture in flight | A tool change cancels every gesture each member's dispatcher has in flight, and the incoming tool inherits none. |
| Yoke-wide actions and deps | Registered under `<Yoke>`, they sit at the yoke's node, so every member resolves them under its own. A member's own registration of the same id or dep name wins in that member. |
| Chrome's reach | `trigger`, `begin`, `list`, dep reads, and tool reads under `<Yoke>` answer from the member last used. |

History is not a yoke's: each canvas sources `history` from its own scene in its own scope, so canvases on a
yoke share a history only when they show one scene.

A yoke whose members have all unmounted, or that has none yet, is passed over by reads from above it, which go
on to the newest non-empty sibling instead.

## Nested scopes { .react }

A canvas rendered in another canvas's `children` mounts its scope under the outer canvas's scope, which is then
its parent in all three trees.

- **The outer canvas answers for itself.** Its scope does not descend, so its own dispatcher, actions, and
  tool read from its own node, whichever inner canvas was used last.
- **A root reads the one last used.** From above, a lookup starts at whichever of the two was activated last.
  An inner canvas resolves what it lacks from the outer one, then the root.
- **Activation goes to the innermost surface.** A press, wheel, or context menu activates the scope of the
  innermost surface that runs that channel ([§5.6](06-the-dispatcher.md)), except that a wheel an outer surface
  handles activates that one's; a press on
  the outer canvas, outside the inner one, activates the outer scope and takes the root's reads back from the inner.
- **The inner canvas ranks its own deps.** The outer canvas's `children` render under `<DepRank rank={2}>`, but
  the inner canvas's scope starts its ranks afresh, so its presets still cover its own sources and its children
  cover both, as on a canvas of its own.

## Roots { .react }

A root is a provider with no parent of its kind above it. Chrome mounted beside the canvases reads and writes
through it, and reaches the scope last used.

| Provider | Node | Notes |
|---|---|---|
| `<ActionsProvider>` | `ActionsNode`, descending | Also provides the tree's menu host. Runs actions with the dep registry in scope where it is mounted, or, for an action run from a scope, that scope's. Mounts no input listener. |
| `<DepRegistryProvider>` | `DepNode` from `createDepRegistry()`, descending | |
| `<ActiveToolContextProvider initialActive>` | `ToolNode`, descending, owning a tool | `initialActive` (default `null`) seeds the slot and wins over the first `useTools` call's `active`. |
| `ActionsScope`, `DepRegistryScope`, `ActiveToolScope`, with `SelectionScope` and `PointerScope` | One root each | Hands down the state in scope, or a root of its own with `isolate` or where none is in scope. |
| `ActiveToolContextProviderIfRoot`; core's `ActionsProviderIfRoot` and `DepRegistryProviderIfRoot` | | The scope of its kind, without `isolate`. |
| `WeaselProvider` (core) | One of each, plus selection, pointer, and `ToolsScope` | Passes its `isolate` to every one. |

Changing `isolate`, or the providers above, keeps a scope's children mounted: their registrations and what they
publish move to the scope now in effect. An `ActiveToolScope` that takes over from the tool in scope starts on it.

`createDepRegistry()` is a root dep node's registry and works without React, for a dispatcher driven by hand.

An app with one canvas needs no root: the canvas's scope is one. A root is for app-wide actions and deps that
every canvas should resolve, and for chrome that has to reach whichever canvas was used last. `WeaselProvider`
with `isolate` cuts a subtree off from the providers above it, so the canvases inside share nothing with the
rest of the page.

## Lookups

A lookup starts at a node and walks its `chain()` out to the root, answering from the first node that holds
what is asked. Where it starts:

| Read made at | Starts at |
|---|---|
| A scope | The scope itself, even with scopes nested inside it. |
| A yoke | The member scope last activated, or the newest member where none has been. |
| A root | The same, down through any yoke, to a scope. |

So **a scope answers from itself, then its yoke, then the root; a root or a yoke answers from the active
scope.** What each registry looks up that way:

| Registry | Looked up | Rule |
|---|---|---|
| Actions | An action by id | The nearest registrant wins. A node that muted the id answers absent, but a registrant nearer the start than the mute still wins. |
| Actions | Tunings and binding overrides | Every node's from the root down to the start applies; an inner scope's override beats an outer one's, and a later one beats an earlier in one node. |
| Actions | `list()` | Every id registered anywhere on the chain, each resolved from the start. |
| Actions | The deps an action runs with | The dep registry of the start node, or the nearest above it that has one; for a scope, its own. |
| Actions | The dispatcher `begin` uses | The newest dispatcher set on the start node, or on the nearest above it. A canvas sets its own on its scope. |
| Deps | A dep by name | The first node holding a source, read with `below` across scopes ([§5.4](04-deps-dependencies.md)). |
| Tools | The active tool | The first node on the chain that owns a tool: a scope's own, or its yoke's, or the root's. |
| Last operation | The operation to show or rerun | One keeper per tree, held at its root; it reads deps, actions, and tunings from the active scope. |

`registry.outer` is the actions registry of the node one tier out, `null` at a root; `registry.reflection` and
a dep registry's `reflection` hold what was registered at that node alone.

`actionScopeOf(registry)` returns the `ActionScope` a registry runs actions from, or `null` for a registry that
is not one of the kit's. Chrome that lists actions asks each one through it as `trigger` would:

| `ActionScope` member | Answers |
|---|---|
| `depsOf(a)` | The deps `a` is asked and run with in the active scope. |
| `eligibleNow(a)` | Whether `a`'s `eligible` rule lets it run there now, read through that scope's `ruleCtx` dep. |

## Activation

A scope becomes the active one when its canvas is used. The dispatcher calls `activate` on its scope's actions
registry on a `pointerdown`, a `wheel`, or a `contextmenu` that landed in its surface, and on mount when it has
`claimKeys`. Moving DOM focus alone activates nothing.

| `ActionsRegistry` member | Does |
|---|---|
| `activate(opts?)` | Takes the keys (unless `opts.keys` is `false`, as a dispatcher with its keyboard channel off asks), moves the scope's dep and tool nodes, then puts the scope last in its tree's activation order. |
| `isActive()` | Whether a lookup from the root of this registry's tree starts here. A dispatcher with no canvas asks it before handling a key. |
| `holdsKeys()` | Whether this scope is the one last activated on the page, in any tree, of those still mounted ([§5.9](09-keys.md)). |
| `dropKeys()` | Leaves the key order; the keys go back to the scope activated before it. |

- The dep and tool nodes move before the actions node, so a subscriber told the actions changed reads the deps
  and tool of the canvas it was told of.
- Unmounting a scope takes it out of the activation order and the key order, and lets go of its part in the last
  operation. The next read from above starts at the scope activated before it, or at the newest member left where
  none has been.
- The actions, deps, and tools are three trees, and every node of one tree shares its version and listeners.
  Registering or releasing anywhere in a tree, or moving its active scope, tells every subscriber to that tree.

## The active tool in a tree { .react }

`ActiveToolContextValue` is what `useActiveToolContext()` returns, and what the `activeTool` dep carries:

| Member | Shape |
|---|---|
| `active` | `string | null`: the focused tool's id; `null` when none holds the slot. |
| `hotkeyStack` | `readonly string[]`, frozen: the tools held by a hotkey, newest last. |
| `setActive(id)` | `(string | null) => void` |
| `pushHotkey(id)` | `(string) => () => void`: holds `id` on top; the release removes this hold alone, wherever it then sits. |
| `popHotkey(id?)` | With `id`, removes that tool's own entry wherever it sits; with none, pops the top. |

- **Writes go to the owner.** A read or write anywhere resolves to the first owning node on the chain, so
  `setActive` from a toolbar at the root changes the tool of the canvas last used, and from under `<Yoke>` the
  yoke's.
- **A hold is released where it was pushed.** The owner a root reads through moves with the active scope;
  `pushHotkey`'s release goes back to the owner it was pushed onto, even after another canvas becomes active.
- **A new owner starts on the tool in effect around it**, so a tool seeded above a canvas before it mounted
  is kept.
- `useActiveToolContext()` throws with no tool node in scope; `useOptionalActiveToolContext()` returns `null`.
  Inside any `<InputScope>` there is one.

## Read from

`packages/routing/src/interactions/actions/`: `inputScope.tsx`, `scopeNode.ts`, `actionScope.ts`, `depNode.ts`,
`depRegistry.tsx`, `ActionsProvider.tsx`, `activeToolContext.tsx`, `registry.ts`, `scopeOperationHost.ts`, and
`keyOrder.ts`; `packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx` and `dispatchCore.ts`
(activation, `endOutgoingTool`); `packages/routing/src/tools/toolsScope.tsx`; `packages/routing/src/index.ts`,
`src/react.ts`, and `package.json`; `packages/core/src/canvas/SceneCanvas/SceneCanvas.tsx` (the wrapper),
`src/canvas/SceneCanvas/props.ts` (`yoke`), and `useSceneStandardActions.ts` (`setDispatcher`, `history`);
`packages/core/src/WeaselProvider.tsx`, `src/canvas/SceneCanvas/ActionsProviderIfRoot.tsx` and
`DepRegistryProviderIfRoot.tsx`, and `src/barrel/routing.ts`; `packages/labkit/src/canvas/CanvasStack.tsx`
(`yoke`) (2026-12-12).

Not yet covered here, and still to be read from the source: how the menu host view resolves rows per scope
(`menuHostView`), how the last-operation keeper hands off when a scope leaves (`LastOperationKeeper.hostLeft`),
and `ToolsScope`, which publishes a canvas's tools to `useScopedTools` and belongs with
[§5.12](12-tools.md).
