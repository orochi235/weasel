---
packages: [core, editing, routing, select]
---

# 3.16 Selection

The selection is the transient set of node ids an edit acts on. It is session state, not document content:
it never appears in `toJSON`, it has no id, and a saved selection is an app's own `string[]` passed back to
`set`. A scene keeps one for each editing session, and a `SelectionApi` over that store is what a canvas, a
tool, and a panel read and write.

The store and its rules are core's, on every `Scene`, with no React. The `SelectionApi` type is defined in
`@weasel-js/routing` and re-exported by core. `createSelection` and the `useSelection` hook come from
`@weasel-js/editing`; `viewerSelection` and `createOperandList` are on the root of `@weasel-js/core` and on
`@weasel-js/core/engine`. The selection context is React.

Selection as a pure value (`select`, `intentOf`, policies, ranges, and selection over a tree) is
[§2.8](../02-foundations/08-selection-as-a-value.md); this page uses its terms. A group is a node, not a
selection ([§3.3](03-the-tree.md)). Which session a selection belongs to is
[§3.17](17-editing-sessions.md), and how history restores one is [§3.13](13-history-on-a-scene.md). Marquee
and lasso are [§6.1](../06-editing/01-selecting.md). The guide teaches selection in
[Chapter 8](../../08-selection-and-groups.md).

## The scene's store

| Scene member | Meaning |
|---|---|
| `getSelection()` | The selected ids, `readonly NodeId[]`. The array keeps its identity until the selection changes. |
| `setSelection(ids)` | Selects the ids of `ids` the scene keeps (below). Subscribers hear of it only when that changes the selection. |
| `selectable(ids)` | `ids` as `setSelection` would keep them; the same array when it keeps every id. |

With `subscribe`, these make the scene a `SelectionStore`
([§2.8](../02-foundations/08-selection-as-a-value.md#where-a-selection-lives)).

What `setSelection` keeps of the ids it is given:

- each id once, at its first place;
- only ids that name a node in the scene;
- no node that is locked or hidden;
- no page structure ([§3.10](10-pages.md));
- no id with an ancestor among them. A selected node holds its subtree, so the selection keeps only the
  outermost of the ids written to it.

Changing the selection is never an undo step of its own.

## A selection api

```ts
interface SelectionApi {
  current: readonly NodeId[];
  get(): NodeId[];
  set(ids: NodeId[]): void;
  add(id: NodeId): void;
  remove(id: NodeId): void;
  toggle(id: NodeId): void;
  clear(): void;
  contains(id: NodeId): boolean;
  applyClick(id: NodeId, modifiers: { shift: boolean; meta: boolean; ctrl: boolean },
             between?: (from: NodeId, to: NodeId) => readonly NodeId[]): void;
  intentOf(modifiers: { shift: boolean; meta: boolean; ctrl: boolean }): SelectIntent;
  adapterMethods: { getSelection: () => NodeId[]; setSelection: (ids: NodeId[]) => void };
}
```

- `current` is for rendering and `get()` for event callbacks, where a captured `current` would be stale.
- `add` appends in multiple mode and replaces in single mode. `toggle` does the same when the id is not
  selected.
- `applyClick` resolves a press under the click policy below. `between` is what the pressed surface counts
  as a range from the last pressed id to `id`; a canvas answers the nodes in the box the two span. Without
  it a range walks the selection's order.
- `intentOf` answers what a press with those modifiers would do. A tool reads it and never assumes which key
  extends.
- `adapterMethods` are the two methods an adapter's selection slice takes ([§3.18](18-the-adapter.md)).

## Click policy

`SelectionOptions` is the policy, and what a selection starts with. A canvas takes it as its `selection`
prop; `useSelection` takes it with a store.

| Option | Default | Meaning |
|---|---|---|
| `mode` | `'single'` | `'single'` replaces on every click. `'multiple'` lets the keys below toggle and range. |
| `extend` | Cmd on Apple platforms, Ctrl elsewhere | The key that adds or removes the pressed id: `'shift'`, `'meta'`, or `'ctrl'`. Ignored in single mode. |
| `range` | `'shift'` | The key that selects everything from the last pressed id to this one. When `extend` is `'shift'`, nothing ranges unless `range` names another key. It beats `extend` when both name one key. Ignored in single mode. |
| `order` | The order the store paints in, back to front, when the store is a scene | `() => Iterable<NodeId>`: the sequence a range walks, such as a layer panel's rows. With no order and no `between`, the range key replaces. |
| `initial` | `[]` | What an empty store is seeded with: node ids, or plain strings taken as ids. |
| `lock` | `false` | `true` makes every mutator (`set`, `add`, `remove`, `toggle`, `clear`, `applyClick`) do nothing. Undo, redo, and other writers of the store still move it. |

A range starts from the id the last click anchored on. When something else has set the selection since (a
marquee, an undo, a replacement), it starts from the selection's last id.

`<SceneCanvas selectable={false}>` stops the canvas writing the selection: no click, marquee, lasso, action,
or tool, and no op committed through the adapter it hands its tools. The app's own `SelectionApi` still
writes, the canvas draws what it holds, and undo and redo still restore the selection each entry recorded.
The default is `true`.

## Who owns it

| Where | What it is |
|---|---|
| The scene's store | Where the ids live by default. One per editing session. |
| `<SceneCanvas selection>` | Either `SelectionOptions`, the policy for the selection the canvas builds over its scene's store, or a `SelectionApi`, which the canvas draws and writes through in place of its own. |
| The selection context | The ambient store a canvas publishes its selection into, for UI outside the canvas. |
| The adapter | `getSelection` and `setSelection`, which a selection op writes through. |

`isSelectionApi(value)` tells the two forms of the `selection` prop apart.

### The selection context { .react }

`useSelectionContext()` answers a `SelectionContextValue`:

| Member | Meaning |
|---|---|
| `selection` | The most recently published selection. Empty when no canvas has published, or the active canvas's selection is empty. |
| `kinds` | An optional kind label per id, parallel to `selection` (`'rectangle'`, `'path'`, `'group'`). Entries may be `undefined`; treat it as best effort. |
| `publishSelection(ids, kinds?)` | Sets the selection by hand, until a canvas next publishes its own. The same content again does not re-render readers. |

`SelectionContextProvider` supplies one of its own, and `SelectionContextProviderIfRoot` only where no provider
is above. `<SelectionScope isolate?>` does either, and keeps its children mounted when it switches.

## Factories

| Factory | From | Meaning |
|---|---|---|
| `createSelection(store, options)` | `@weasel-js/editing` | The kit's selection over a store, with the click policy read from `options()` at each write. Not a hook: the caller re-renders on the store's changes itself. It is the `SelectionFactory` editing's presets hand a canvas. |
| `useSelection(opts?)` | `@weasel-js/editing` | The same as a hook. `opts` is `SelectionOptions` plus `scene`, the store to keep the selection on. |
| `viewerSelection(store)` | `@weasel-js/core` | What a canvas keeps when no preset builds a selection: it reads the store live and ignores every write, so no input the canvas runs changes it. One view per store. |

- **`useSelection({ scene })` shares the scene's selection.** Every consumer of the scene sees one
  selection, and undo and redo restore it. `initial` then seeds only a store that holds none yet, once per
  store. Without `scene` the hook owns a selection nobody else sees.
- **The hook returns the same object while `scene` is the same store,** so it is safe as a memo or effect
  dependency. The calling component re-renders when the selection changes.
- **A selection kept off the scene does not get the scene's rules by itself.** `scene.selectable(ids)` is the
  rule to apply to it, so it holds what the scene's own would.

## Operands

Editing actions do not read the selection. They read the `operands` dep
([§5.4](../05-input/04-deps-dependencies.md)): the ids an edit acts on, and where it hands back the ids it
leaves to act on next.

```ts
interface OperandsDep {
  get(): readonly NodeId[];
  set(ids: readonly NodeId[]): void;
}
```

- `get()` answers the ids to act on now, in the provider's order.
- `set(ids)` takes what an edit leaves behind (a duplicate's copies, a new group, none after a delete) and
  what an undo of the edit puts back.
- By default the operands are the selection, so an edit acts on what is selected and selects what it made.
- `createOperandList(ids = [])` holds operands in a list of its own: an edit acts on them, and what it hands
  back replaces them. It is how an edit is pointed at nodes no selection names.

The dep holds ids and no geometry, so a 3D host supplies it the same way.

## Selection in history

Each history entry records the selection around its edit, and undo, redo, and a jump put it back, into the
session that stepped ([§3.13](13-history-on-a-scene.md#what-an-entry-restores)). A `lock` on the selection
does not stop that restore, and neither does `selectable={false}`.

## What leaves a selection

When an edit removes, hides, or locks a selected node, the node leaves the selection of every session. The
same pass drops an id an ancestor now holds. Subscribers are not told separately: the edit that took the
node is what they hear about. `loadState` drops the selected ids its snapshot does not hold.

## Read from

`packages/core/src/core/scene/sessions/sceneSelection.ts`; `selectionContract.ts`, `viewerSelection.ts`,
`readOnlySelection.ts`, and `legalSelection.ts` in `packages/core/src/core/selection/`;
`packages/core/src/interactions/actions/depTypes/operands.ts`; `packages/core/src/canvas/SceneCanvas/SceneCanvas/props.ts` (the
`selection` and `selectable` props); `packages/editing/src/selection/useSelection.ts`;
`packages/routing/src/vocabulary.ts` and `packages/routing/src/ambient/SelectionContext.tsx`; and
`packages/select/src/select.ts` (2026-12-12).

Not yet covered here, and still to be read from the source: `ChromeState` and `buildChromeState`, the
selection's drawn bounds and handles, which belong to §5.15; `MULTI_RESIZE_TARGET_ID`, the id a canvas
addresses a multi-selection's union box by; `usePublishSceneSelection`, which feeds the selection context;
and the internal `legalSelection` and `readOnlySelection` views a canvas wraps an app's api in.
