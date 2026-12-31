# 16. Tools

Since Chapter 13, the mouse has done one set of things in Stoat: a click selects, and a drag moves or resizes. An
editor usually has several sets, and the user picks one at a time: one for selecting, one for drawing, one for
panning. This chapter adds them as tools. A palette above the canvas lists Select, Box, and Hand, each with its key.
Select keeps Chapter 13's clicks. Box draws a new box, label and all, where you drag. Hand pans the view, and
holding Space picks it up for as long as the key is down. The overview shares the active tool with the main canvas.

```weasel-embed
chapter: 16
width: 832
height: 600
```

The tools are in `tools.ts`, new in this step:

```ts
--8<-- "stoat/src/steps/16-tools/tools.ts"
```

`BoxInsert.tsx` builds what the box tool draws, and `Stoat.tsx` mounts the tools on both canvases and lists them in
the UI kit's `<ToolPalette>`. `bindings.ts` keeps Chapter 13's two actions but drops their bindings, which the
select tool holds now.

## What a tool is

A **tool** is a list of bindings that are live while it is the canvas's **active tool**, or while a key that holds
it is down. It handles no input itself. The dispatcher owns the gesture, as Chapter 13 said, and the action a
binding names owns the work, the preview and the commit of Chapter 14. A tool decides only which bindings are in
play.

That is where Chapter 13's tiers come from. The dispatcher ranks `hotkey` above `active` above `ambient`. Until now
nearly every binding was ambient: an action's own `defaultBinding` or a preset's, live whatever tool is active. A
tool's bindings are `active` while it is the active tool and `hotkey` while its key holds it. So the active tool
outranks everything ambient on the same input, and a held tool outranks the active one. Stoat shows the first half:
the kit's move is ambient, so a drag on a box moves it under Select, and under Box the box tool's drag wins and
draws.

`defineTool(def)`, from `@weasel-js/routing`, builds a tool from a `ToolDef`. Stoat's tools use these fields:

| Field | Meaning | In Stoat |
|---|---|---|
| `id` | The tool's id. | `select`, `box` |
| `bindings` | Its whole input surface. | Two clicks; one drag |
| `keybinding` | The key that makes it the active tool. | V, R |
| `presentation` | What a palette shows: a label, a group, an icon, a description. | A label, an icon, and a group |
| `capabilities` | What it does, for a mode to allow or bar (Chapter 29). | The box tool `shape.create` |
| `cursor` | The cursor while input goes to it. | The box tool's crosshair |

The select tool is Chapter 13's two click bindings, moved off the actions and onto a tool. Nothing else changed
about them, but where they live decides when they apply: a click selects only while Select is the active tool.
Under Box, a click on Start does nothing, because no live binding answers it. [`ToolDef` and
`defineTool`](reference/05-input/12-tools.md#tooldef-and-definetool) lists every field.

A presentation's `icon`, like an action's, is an `IconRef`: a glyph's name qualified by the package that draws it, as
`editing:select` is editing's arrow. `icon()` makes one, and the typecheck refuses a name no installed package
draws. Each package and app has an `icon()` of its own, built by `scopedIcon` from `@weasel-js/icons`; Stoat's is in
the `icons.gen.ts` that `tools.ts` imports. [Namespaced names](reference/11-app-chrome/04-icons.md#namespaced-names)
has the rest.

## The hand tool

The hand is core's, built by `useHandTool(opts)`. It is the smallest tool in the kit, one binding: a drag with any
modifiers, over anything but UI floating on the canvas (the target `THROUGH_CHROME`), to the action
`viewport.dragPan`. The action owns the gesture, the writes to the view, and the grabbing cursor. The tool passes
it two params, `axis` (both, or only x or y) and `inertia` (momentum after release).

It passes them as a **thunk**, a function the dispatcher calls whenever it needs the params. The hook keeps the
latest options where the thunk reads them, so options written inline do not build a new tool on every render.

H makes the hand the active tool, and its `hotkey: 'space'` holds it while Space is down. Stoat asks for it in
`TOOLS` with `hand: true`, since core offers it to every canvas under that id. A canvas registers `viewport.dragPan`
once a tool binds it, so the hand pans without the view preset Chapter 17 turns on.

## A tool that makes things

The box tool also has one binding: a drag to the kit's `insert` action, with `params: { kind: 'box' }`. The kit's
rectangle tool binds the same drag with the kind `rect`. `insert` is an ongoing action: it previews the new node
while the drag runs and commits it on release, and a drag too small to make a node commits nothing. The binding's
`mods`, `INSERT_DRAG_MODS` from `@weasel-js/editing`, let the drag carry the modifiers `insert` reads while it
runs, such as Alt, which grows the box from its center. The kit's `insert` preset, added to `FEATURES` in this step,
registers the action once a tool binds it.

What the drag makes is decided by the **`insert` dep**, never by the tool. `insert` asks it for the node at
release, so changing what a tool makes means changing the dep, and every tool binding `insert` with that kind
follows. There are two ways:

| Way | What it does | When it fits |
|---|---|---|
| `<SceneCanvas insertNodeFactories={{ box: factory }}>` | `factory(bounds, extras)` returns one node's `data`, and optionally its `pose`. The dep mints the id, picks the parent and layer, and commits it. | The tool makes one node, placed where the kit would place it. |
| `useDepSource('insert', (below) => …)` in a child of the canvas | Replaces the dep, handing the kinds it does not make to `below()`. | Anything else. |

Stoat needs the second, because a box is two nodes, the box and the label Chapter 5 made its child, and a factory
returns one. So Stoat writes its own dep, as Chapter 10 said it would:

```tsx
--8<-- "stoat/src/steps/16-tools/BoxInsert.tsx"
```

`BoxInsert` is rendered as a child of each canvas, where Chapter 10's rank 2 covers the dep the `insert` preset
sources. Its three methods:

| Method | What Stoat's does |
|---|---|
| `commit(bounds, extras, ends, select)` | Called once, at release, with the drag's box in world units and the binding's params in `extras`. It makes the box and its label in one `scene.applyBatch`, one undo entry named "Draw box". |
| `peek(bounds, extras, ends)` | The node a drag would make, for the preview. It answers `null` for a box, since a box is two nodes, and the preview is then the outline of what the drag spans. |
| `layer()` | Tells `insert` which layer the node will go on: `boxes`. |

`insert` clears the selection at the press, and `select` is the selection change to make at the commit.
`createCommitSelectionOps(select, id, label)` writes it into the same entry, so an undo brings back what was
selected.

`commit` and `peek` hand any other kind to `below()`. That matters even here: the Group action asks `peek` for a new
group's data, which is how `GROUP_FACTORIES` (Chapter 9) still reaches it. [Making
shapes](reference/06-editing/06-making-shapes.md) covers the dep's other methods and the factories.

## A tool with state

Stoat's tools hold nothing, so they are module constants. The kit's polygon tool, `usePolygonTool` from
`@weasel-js/editing`, shows what a tool with state needs. It binds the same drag to `insert` with the kind
`polygon`, and keeps a side count that ArrowUp and ArrowDown change, even mid-drag.

The count is a tool option (below), which `insert` reads on every preview frame and again at commit, so a change
made mid-drag reaches both the preview and the polygon that lands. The action that steps it,
`polygon.adjustSides`, belongs to the tool, so the tool declares it in `ToolDef.actions`, and the canvas registers
it for as long as the tool is mounted.

The arrows are the tool's own bindings, `active` while it is, so they outrank the ambient nudge on the same keys. A
wheel steps the count too, through a binding with Chapter 12's `phase: 'engaged'`. It is live only while the
polygon's own drag is in flight, so at any other time the wheel falls through to the view's own bindings.

**A tool hook never calls `useAction`.** The component that builds a tool usually renders the canvas, so it runs
above the canvas's input scope, where `useAction` registers nowhere or in the wrong scope, without an error.
Actions declared on the tool are registered by the canvas, inside its own scope.
[Reference tools](reference/05-input/12-tools.md#reference-tools) compares the hand, the rectangle, and the
polygon.

## The active tool

A canvas takes its tools as a prop. Stoat hands both canvases the same ones, a tool to start on, and a child that
sources the dep. This is the end of the main canvas:

```tsx
--8<-- "stoat/src/steps/16-tools/Stoat.tsx:keymap-hint"
```

`tools` is a patch over the tools the canvas mounts by itself: a `Tool` adds or replaces one, `true` mounts one the
canvas offers, and `false` leaves one out. `defaultActiveTool` is the tool the canvas starts on. Without one it is
`select` when a tool of that id is mounted. Until this step Stoat had no tools, and a canvas with none has **no
active tool**. That is a working state: the canvas routes ambient and held bindings alone, which is all Chapters
13 to 15 needed.

The canvas keeps its tools with a hook, `useTools`, whose result is a `ToolsApi`:

| Member | What it is |
|---|---|
| `active` | The active tool's id, or `null`. |
| `setActive(id)` | Changes it, and cancels any gesture in flight, as Chapter 14's table said. |
| `routed` | The tool input goes to now: a held tool while one is held, and the active tool otherwise. |
| `registry` | Every mounted tool, by id. |

Keys reach tools through three actions the canvas registers:

| Action | Bound from | Does |
|---|---|---|
| `tool.activate` | Each tool's `keybinding`: V, R, H. | Makes that tool the active tool. |
| `tool.offhand` | Each tool's `hotkey`: Space for the hand. | Holds that tool while the key is down, between gestures only, and lets go when it comes up. |
| `tool.resetToDefault` | Escape. | Returns to the tool the canvas started on, when nothing else took the Escape first. |

Each canvas has an active tool of its own, so a palette would switch only one of them. Chapter 15 named the fix:
a yoke. Both canvases join one, and the active tool is the yoke's, shared by both:

```tsx
--8<-- "stoat/src/steps/16-tools/Stoat.tsx:yoke"
```

```tsx
--8<-- "stoat/src/steps/16-tools/Stoat.tsx:scene-canvas"
```

So R pressed in the main canvas puts the overview on the box tool too, and a box can be drawn in either.
[The active tool](reference/05-input/12-tools.md#the-active-tool) covers the hotkey stack, modes' default tools,
and running tools outside a canvas.

## Cursors, briefly

A tool's `cursor` is the cursor the canvas shows while input goes to it: a CSS cursor name, as the box tool's
`'crosshair'`, or one of the kit's glyphs. The hand's is `'grab'`, and while it drags, `viewport.dragPan` shows its
own grabbing cursor. Chapter 18 covers the rest: how a canvas picks a cursor for what a press there would do.

## Tool options

Some tools have settings their user changes while using them: the rectangle's fill and stroke, the polygon's side
count. A tool declares them in `ToolDef.options`, as a group of settings that are params of the actions it binds.
The canvas keeps their values, and while the tool is live it hands them to those actions. Several tools bind
`insert`, and only the live tool's options reach it: the rectangle's fill and stroke arrive at the `insert` dep as
`extras.style`. A value is kept per tool, or under a shared name several tools read, as the kit's shape tools share
their fill and stroke.

Stoat's box tool declares no options, and its dep paints every box the same. Chapter 21 draws options in a panel, and
[Tool options](reference/05-input/12-tools.md#tool-options) has the full shape.

## Tool sets and a palette

A palette needs the tools in an order, and a **tool set** gives one. `toolSet(id, members)` names tools by id. It
never holds the tools themselves, since a tool is often built by a hook that keeps its state. A member may be
another set, and `toolIdsOf(entries)` opens them all into one list of ids. The kit ships its own: core's
`VIEW_TOOLS` (the hand), and editing's `SELECT_TOOLS` and `SHAPE_TOOLS`. Each is named for the presentation group its
tools sit in, and Stoat's set follows them: a `select` set, a `shape` set, and `VIEW_TOOLS`.

`<SceneCanvas>` publishes its `ToolsApi`, and `useScopedTools()`, from `@weasel-js/routing/react`, reads it from
anywhere under the same `<WeaselProvider>`. The UI kit's `<ToolPalette>` reads its tools that way, so Stoat hands
it only the set to show:

```tsx
--8<-- "stoat/src/steps/16-tools/Stoat.tsx:tool-palette"
```

`include` picks the tools and their order: one group of buttons for each set inside the set, with a rule between
groups, and each group's tools in the order its set names them. A button draws its tool's glyph, its label, and its
key, read back from the bindings the way Chapter 15's buttons read theirs. A click calls `setActive`, and the active
tool's button carries `aria-current`. Both canvases share the yoke's active tool, so whichever one answers the hook,
the palette shows and sets the same thing.

The palette can also put several tools behind one button, as a stack that opens a menu of them. [Tool
sets](reference/05-input/12-tools.md#tool-sets) lists every set the kit ships.

## Testing the step

```tsx
--8<-- "stoat/src/steps/16-tools/Stoat.browser.test.tsx"
```

R makes Box the active tool, and a drag under it draws a box: one "Draw box" entry in the history, a fill painted
where the drag went, and a label that names the box in the list. A click on Start under Box selects nothing, and the
same click under Select selects it, so a tool's bindings apply only while it is active. A drag with Space held moves
the view and leaves the history unchanged and Select still active.
