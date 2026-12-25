---
packages: [select]
---

# 2.8 Selection as a value

`@weasel-js/select` answers one question: which ids a press selects, under the toggle, range, and anchor
rules a surface configures. It has one entry point, no React, and no DOM, and it is generic over the id
type `K`, which may be anything but `null` or `undefined`: the types refuse both, because a missing anchor, a
root's parent, and a node nothing holds are each spelled `null`.

Its users are the lists and grids of the UI kit
([§11.2](../11-app-chrome/02-headless-behavior.md)) and the canvas's click rules
([§3.16](../03-the-scene/16-selection.md)). The guide teaches selection in
[Chapter 8](../../08-selection-and-groups.md).

## A selection and a press

A `Selection<K>` is `{ ids, anchor }`: what is selected, and the end a range extends from, `null` when there is none.

```ts
const policy = { mode: 'multiple', toggle: ['meta', 'ctrl'], range: 'shift' } as const;
const next = select(state, id, intentOf(modifiers, policy), { order });
```

| Function | What it answers |
|---|---|
| `intentOf(modifiers, policy)` | The `SelectIntent` a press carries. |
| `select(state, id, intent, context?)` | The selection after pressing `id` with that intent. |
| `rangeOf(order, from, to, forceSingle?)` | The ids from `from` to `to` in `order`, ends included, less those `forceSingle` holds. Empty when either end is not in `order`. |

A `SelectPolicy` states a surface's convention: a list usually toggles on Cmd or Ctrl and ranges on shift,
and a canvas toggles on shift.

| `SelectPolicy` field | Meaning |
|---|---|
| `mode` | `'single'` always replaces. `'multiple'` lets the policy's keys toggle and range. |
| `toggle` | The key or keys that toggle: `'shift'`, `'meta'`, or `'ctrl'`. |
| `range` | The key that ranges. |

`modifiers` is a `SelectModifiers`: a boolean for each of `shift`, `meta`, and `ctrl`.

| `SelectIntent` | What the press does |
|---|---|
| `'replace'` | Selects the pressed id alone, and makes it the anchor. |
| `'toggle'` | Adds the id, or removes it when it is selected, and makes it the anchor. |
| `'range'` | Selects the ids from the anchor to the pressed id, and keeps the anchor. |
| `'alone'` | Selects the pressed id alone. What a press on an id `forceSingle` holds does under any intent. |

A `SelectContext` is what a press is resolved against besides the selection:

| `SelectContext` field | Meaning |
|---|---|
| `order` | The sequence a range walks. |
| `between(from, to)` | The ids a range covers, where the surface decides that instead of an order: a canvas's nodes in the box the two span. Taken ahead of `order`. |
| `forceSingle(id)` | Whether an id is selected only alone, a locked layer for one. Default: none. |

The rules:

- **A range key beats a toggle key** when a press holds both.
- **A range with nothing to walk replaces.** That is a range with no anchor, with neither `order` nor
  `between`, or one that covers no ids.
- **An id `forceSingle` holds is never part of a set.** A press on it is an `'alone'` press whatever its
  modifiers, a range walking past it skips it, and a toggle drops it from what was selected.
- **`select` returns `state` itself when nothing changes**, so a caller can compare by reference. A toggle
  always returns a new selection.
- **Ids compare as a `Set` compares them**: `NaN` is itself, and `-0` is `0`.

## A selection over a tree

A node is selected whenever something that holds it is. `ParentOf<K>` is the tree as a selection reads it:
a function from an id to its parent, or `null` or `undefined` at a root, so neither can be an id.

| Function | What it answers |
|---|---|
| `holderOf(selected, id, parentOf)` | The selected id that holds `id`: `id` itself when it is selected, else its nearest selected ancestor, else `null`. Throws a `RangeError` when `parentOf` leads back to an id before the walk meets a selected one. |
| `outermost(ids, parentOf)` | `ids` less every id an ancestor in `ids` already holds, in their order: what a selection over a tree keeps explicitly. Returns `ids` itself when none is dropped. Throws a `RangeError` when `parentOf` has a cycle anywhere above a listed id, through selected ids or not. |

## Where a selection lives

A `SelectionStore<K>` is somewhere a selection can live outside the component that edits it:
`getSelection()`, `setSelection(ids)`, and `subscribe(listener)`. Core's `Scene` satisfies it, and so does
any store with the same three methods.

`createSelectionStore(initial = [])` is a store holding the ids itself, each once. A set that leaves the
ids as they were tells no one and keeps the array readers hold.

## Read from

`packages/select/src/index.ts`, `select.ts`, `same.ts`, `store.ts`, and `tree.ts`, and the package's
`README.md` (2026-12-12).
