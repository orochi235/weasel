# 10. Deps and the adapter

Stoat's "Add box" action closes over the scene, because Stoat holds the scene and declared the action beside it.
The kit's actions cannot do that: `delete` was written long before Stoat existed, and it still deletes Stoat's
selection. This chapter is about how. Stoat gets a "Paint" command that fills the selected boxes with a color
the app holds, picked with the swatch beside its toolbar button. The action behind it is a constant declared in a file of its
own, with no closure over anything: it asks for the scene, the boxes to paint, and the color by name, and gets
each one fresh every time it runs.

```weasel-embed
chapter: 10
width: 832
height: 560
```

The color is React state in `Stoat.tsx`, published under a name, and the action is registered beside it:

```tsx
--8<-- "stoat/src/steps/10-deps/Stoat.tsx:paint-color-dep"
```

The control that sets it is the kit's `ColorField`, beside Paint's button on the toolbar. Its swatch opens the
platform's color picker, and `onChange` reports once, when the picker closes:

```tsx
--8<-- "stoat/src/steps/10-deps/Stoat.tsx:bar-group"
```

The rest is Chapter 9's app.

## What an action needs

An action's `requires` lists the live state its code reads, by name. Each name is a **dep**, short for
dependency. Paint asks for three:

```ts
--8<-- "stoat/src/steps/10-deps/paint.ts:paint-action"
```

The action does not look these up. Whoever runs it does, at the moment it runs: `trigger`, a menu row, and the
dispatcher that runs a key or a drag each read every name in `requires` from a **dep registry** and hand the
action the answers as one object, its `ActionDeps`. The registry holds **dep sources**, functions registered under a
name, and calls the one for each name as the object is built. Nothing is read earlier and nothing is kept, so
an action never sees state older than the click that ran it.

`enabled` gets the same object as `run`, built the same way, so "can it run?" and "run it" read the same state.

Names are typed. `DepSchema` is an interface in `@weasel-js/routing` with one entry per dep, its key the name
and its type what the name answers, and `DepName` is its keys. Every package that supplies a dep adds its entry
by **declaration merging**: it redeclares the interface, and TypeScript merges the two. So `requires: ['scnee']`
is a type error, and `deps.operands` is typed as what the `operands` dep answers.

Three rules follow from how the object is built:

- **Every dep may be absent.** `ActionDeps` is `Partial<DepSchema>`: a name no source answers is `undefined`,
  and an action guards every read, as Paint's `run` does.
- **An action reads only what it declares.** In development builds, reading a dep missing from `requires` logs a
  warning and throws, so a forgotten name fails the first time it runs rather than running on `undefined`.
- **A schema entry erases what it cannot name.** The `scene` dep is a `Scene<unknown, string, unknown>`, since the
  kit cannot know any app's data. An action that knows its app's data casts it back, as Paint does:

```ts
--8<-- "stoat/src/steps/10-deps/paint.ts:painted-scene"
```

## What a canvas publishes

`<SceneCanvas>` sources most of what the kit's actions read, in its own scope. These are the ones the chapters
so far have met:

| Dep | What it answers |
|---|---|
| `scene` | The scene the canvas draws. |
| `selection` | The selection the canvas was given: `current`, `set`, `toggle`, `clear`, and the rest (Chapter 8). |
| `operands` | The ids an edit acts on, `get()`, and where it leaves the ids it made, `set(ids)`. The selection, unless something says otherwise. |
| `history` | The scene's history (Chapter 7). |
| `view` | The camera: `get()`, `set(view)`, and more (Chapter 3). |
| `pointer` | Where the pointer is, and in which view. |
| `nodeAtPoint` | The topmost node at a world point. |
| `worldToClient` | A world point's position in the browser window. |

Presets source more: `insert`, which makes a new node from a drag, comes from the `insert` preset, and
`areaSelect`, which the marquee reads, from the select tools. The
[deps](reference/05-input/04-deps-dependencies.md#what-a-canvas-publishes) page lists every dep the kit declares,
and who sources it.

**A registry is a tree.** The `<WeaselProvider>` Stoat mounted in Chapter 9 holds the root registry, and each
canvas registers its sources in a scope of its own beneath it. A read starts in the scope the action runs in,
which for Stoat's buttons is the canvas's, and walks outward: the first scope that holds a source for the name
answers. Inside one scope, several sources under one name stack, and the newest of the highest **rank** answers.
The canvas registers its own sources at rank 0, the components its presets mount at rank 1, and its React
children at rank 2, so a component placed inside `<SceneCanvas>` covers both. Chapter 15 covers scopes, and
what changes with two canvases.

## Publishing your own

Stoat's color is a dep of its own. First its schema entry, merged into routing's interface:

```ts
--8<-- "stoat/src/steps/10-deps/paint.ts:declare-dep"
```

The augmentation names `'@weasel-js/routing'`, where `DepSchema` is declared, even though Stoat imports
everything else from `@weasel-js/core`. An augmentation aimed at a module that only re-exports the interface
merges into a copy of it, and the entry goes missing in some programs and not others. The entry is optional
(`?`) because only Stoat sources it. The last two lines guard against a quieter failure: an augmentation that
stops merging still compiles, and assigning the name to a `DepName` fails the typecheck when the key is gone.
The name is prefixed with the app's, `stoat.`, as Stoat's action ids are, so it cannot collide with one the kit
adds later.

`useDepSource(name, source)` registers a source for as long as the component that calls it is mounted. Stoat
calls it at the top of the app, so the color lives in the root registry. The canvas's scope holds no
`stoat.color`, so a read that starts there walks out to the root and finds it.

**A source returns the latest value, never a captured one.** The registry calls a source each time a dep object
is built, and the source must answer what is true then. Stoat's source, `() => paintColor`, closes over one
render's state, which looks stale, but `useDepSource` keeps the newest function it was handed each render and
calls that one, so the answer is always the latest render's color. What breaks is registering once by hand,
with `registry.register(name, source)` in an effect that never runs again: that closure answers the first
color forever.

A source is a function, so the registry cannot tell when its answer changes. Chrome that caches an action's
`enabled` answer listens with `registry.subscribe` and asks again when the owner calls `registry.changed()`.
Stoat's `ActionButton` asks on every render instead, so a new color reaches it without that.

## Overriding a dep

An app changes what an action reads by sourcing the dep itself, never by editing the action or whatever runs
it. Chapter 8 said the kit's editing actions act on their **operands**, which default to the selection. To
point them somewhere else, source `operands` from a child of `<SceneCanvas>`, where rank 2 covers the canvas's
own: `useDepSource('operands', () => list)`. `createOperandList(ids)`, from `@weasel-js/core`, makes such a
list, holding ids no selection names and taking the ids an edit hands back. Delete, Duplicate, Group, and
Paint then act on the list, and the selection is left alone.

The same move changes what a tool makes. A tool that draws a new box binds a drag to the `insert` action, and
the `insert` dep is what mints the node; sourcing `insert` changes the node without touching the tool. Chapter
16 builds Stoat's box tool that way.

A source is handed `below`, a function that reads the source it covers. An override can handle part of a dep
and pass the rest on: an `insert` source can make the kinds of node it knows and answer `below()` for the
others, so the kit's own tools keep working beside it.

## The adapter

An op's `apply` takes an **adapter**, Chapter 6 said, and has been handed one every time Stoat committed an
edit. Paint commits the same way Chapter 6's "Recolor" does:

```ts
--8<-- "stoat/src/steps/10-deps/paint.ts:paint-run"
```

`defaultCommitAdapter(scene)` answers an adapter that writes straight through the scene's own mutators. It is
the one the kit's default actions fall back to, and the simplest kind there is.

An adapter is the object the interaction layer reads a scene through and writes it back through. The canvas
builds a fuller one over its scene with `sceneToAdapter(scene, options)`, and its picking, moving, reordering,
and inserting all ask that one. Its reads go to the scene: `getNodes()` answers the nodes drawn, in paint
order, and `getPose(id)` the pose as drawn, a live drag's preview included (Chapter 14). Its writes
are ops applied through the scene's history, so anything done through it can be undone.

Nothing in the kit asks for the whole adapter. Each reader is typed by a **slice**, an interface naming only the
methods it calls:

| Slice | Who reads it | What it holds |
|---|---|---|
| `MoveAdapter` | Moving, and the ops that write poses and parents | Nodes, poses, parents, children, and `setPose` |
| `InsertAdapter` | Inserting and pasting | `insertNode`, and the selection to select what it made |
| `OrderedAdapter` | The reorder ops | `getChildren` and `setChildOrder` |
| `AreaSelectAdapter`, `LassoSelectAdapter` | Selecting by area over a bare adapter | `hitTestArea`, `hitTestLasso` |
| `LayerEnumerableAdapter` | Drawing the scene's layers, and picking on parallax layers | `getLayers` |

The canvas's adapter, a `SceneCanvasAdapter`, is all of them at once. Code outside a canvas that needs one for
the same scene calls `useSceneAdapter(scene, options)`, which is `sceneToAdapter` kept across renders until the
scene or an option changes.

An adapter carries the document's reads and writes and nothing else. Everything else an action needs comes
through deps, and the kit draws the line there on purpose: the marquee reads the `areaSelect` dep, not the
adapter's `hitTestArea`, so a host can change what a marquee picks without writing an adapter.

## Writing one by hand

A hand-written adapter puts the kit's ops over a store the kit does not own: an array in React state, a record
in another library's store. It implements only the slices the features in use read, to the conventions every
slice shares. Ids are strings. `getPose` and `setPose` are relative to the node's parent. A list of children
runs bottom first, in paint order, and `null` names the top of the tree.

`applyOpsTo(adapter, ops)` applies ops one by one against an adapter, and `dispatchApplyBatch(adapter, ops, label)`
hands them to the adapter's own `applyOps` when it has one and applies them one by one when it has not. For undo,
the adapter records a batch in its `applyOps`, or the app keeps a history over it with `createHistory(adapter)`
from Chapter 7.

What it gives up is everything a scene does beyond holding nodes. `<SceneCanvas>` takes a scene and builds its
adapter itself, so a hand-written one does not plug into it. Selection, previews, and animation become the
adapter's to supply, through `getSelection` and `setSelection`, `previewPoses`, and `poseTarget`. The
[adapter](reference/03-the-scene/18-the-adapter.md#writing-one-by-hand) page has each slice's members and the
helpers for animating a store the kit does not own.

## The example

This step is Chapter 9's app with a color dep and an action that reads it. `paint.ts` declares the
`stoat.color` entry in `DepSchema` and the `stoat.paint` action:

```ts
--8<-- "stoat/src/steps/10-deps/paint.ts:boxes-in"
```

`enabled` refuses with `'selection-required'` while there are no operands, and `'not-applicable'` while none of
them is a box, such as when the group is selected. `run` fills every box among the operands with the color, as
one undo entry labeled "Paint". Stoat keeps the color in state, starting at a pale yellow no box opens in,
publishes it with `useDepSource`, and registers the action with `useAction`. Since `paintAction` is a constant,
it needs no `useMemo`, unlike "Add box", which closes over the scene. Its `icon` is a droplet. A "Paint" row joins
the Edit menu, and a "Paint" `ActionButton` and a `ColorField` named "Paint color" join the toolbar.

## Testing the step

```tsx
--8<-- "stoat/src/steps/10-deps/Stoat.browser.test.tsx"
```

The tests pin the two things the dep is for. Paint refuses with the kit's reasons until a box is among its
operands, reading them through the `operands` dep. It fills Start with the yellow it starts with, then, after
the color field commits another, with the new color, though the action was registered once and never rebuilt: the
color is read when the action runs. One "Undo" takes back one run. The rest
pin the layout: the canvas narrows with its frame, "Fit page" fits the size it has then, and the seam follows the
pointer in a right-to-left page. They run in a real browser because jsdom has
no WebGL, and `expect.poll` waits for the frame that paints after each change.
