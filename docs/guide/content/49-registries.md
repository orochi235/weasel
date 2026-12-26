# 49. Registries

Everything Stoat has added to the engine went into a registry: a painter in Chapter 4, an action in Chapter 9, a dep
source in Chapter 10, a tool in Chapter 16, a glyph in Chapter 31, an export format in Chapter 40. This chapter says
where each registry lives and who can see it, what happens when two registrations claim one key, and how to read a
registry back while the app runs. The example is a side example, off the line of Stoat: Stoat's first document on a
canvas running Stoat's preset, beside an inspector that lists every action the canvas can reach, every tool it
mounts, and every binding they declare, each read back from the engine.

```weasel-embed
chapter: 49
width: 832
height: 410
```

In the Actions tab, find `stoat.paint`: Stoat's Paint, registered at the root. Check Lock Paint, and its row reads
Paint (locked), with "root, over Paint" beside it, while the Paint button above the canvas shows a lock and stays
disabled whatever is selected; right-click a box, and the menu's Paint row is the locked one too. Clear Lock Paint, select a box, and Paint fills it yellow. Clear Hand tool: the
hand leaves the palette, its row leaves the Tools tab, and its drag leaves the Bindings tab. Pick Box in the palette,
and in the Tools tab "active" moves to it; in the Bindings tab its drag loses its "inactive", and Select's gain it.

## Why registries

Chapter 11 saved a document as JSON, which holds no functions. A node field holding one, such as a container's
layout, was saved as a key, and the scene's `registry` turned the key back into the function when the file was read.
The same move runs through the whole engine. Wherever one part refers to behavior another part supplies, it names
it: a menu row names an action by its id, a binding names the action it runs, a tool set names its tools, a paint
names its kind, and a stroke names its marker. A name can be saved, compared, and written in a schema, and a
function cannot.

A **registry** is a keyed store that a host consults at run time to find what was added to it. Most are asked by
key. A few are asked a question instead: the painters are asked in turn whether they claim a node (Chapter 4), and
the first that does draws it. Every registration returns a release that takes it out again, so what is registered
follows what is mounted, and a component that registers in an effect releases in that effect's cleanup.

## The catalog

A registry's **scope** is how far its entries reach:

| Scope | Lives | Seen by | Holds, for example |
|---|---|---|---|
| Module | One per loaded copy of a package | Every canvas, scene, and renderer on the page | Fonts (Chapter 26), content handlers (Chapter 27), export formats (Chapter 40), and the painters `registerNodeShape` adds |
| Scene | In the scene | That scene alone | The function table in `scene.registry` (Chapter 11), op kinds from `scene.registerOp` (Chapter 6), and the painters in `nodeShapesOf(scene)` (Chapter 4) |
| Provider | In a React provider | The tree beneath it | Actions (Chapter 9), dep sources (Chapter 10), glyphs (Chapter 31), and the slot a canvas publishes its tools to (Chapter 16) |
| Component | In a canvas or a hook | That canvas | Its tools (Chapter 16), its routing traits and property schemas (Chapter 21), the names its presets claim (Chapter 17), and its modes (Chapter 29) |
| Renderer | In one renderer | That renderer | Compiled shader programs, built from the sources registered for the page (Chapter 39) |

Its **rule** is what a second registration under a key already held does:

| Rule | A second registration | Registries |
|---|---|---|
| Stack | Goes over the first and is live; releasing it uncovers the first | Actions, dep sources, glyphs, paint kinds, markers, and export formats |
| Replace | Takes the first one's place, as `Map.set` does: a newer version, not an override | Font outlines, textures, and the mounted canvases |
| Refuse | The same value again changes nothing; a different one throws, unless the call passes `replace` | Baked fonts, op factories, a scene's op kinds, shader programs and effects, painters, content handlers, and preset claims |
| Ask in order | Each entry is asked in turn, and the first that matches answers | Painters, content handlers, and routing traits |
| Fixed | Not possible: the table is handed over whole, and a new table replaces it | `scene.registry`, a canvas's tools, and modes |

Routing traits, property schemas, and modes throw on a name already taken, and have no `replace`. A baked font's
refusal is a rejected promise rather than a throw. Most registries are built on `@weasel-js/registry`, the smallest
package in the kit: a stacking or replacing store on `createReflectable`, and a refusing one on
`createExtensionRegistry`, whose conflict is an `ExtensionConflictError`.
[The registry catalog](reference/15-extending/03-the-registry-catalog.md) lists every registry, with its key, the
call that adds to it, and its package.

## Registrants and shadowing

Each registration in a stacking registry is a **registrant**, and a key holds a stack of them. The top of the stack
is **live**: it is what a lookup answers. The ones under it are **shadowed**: still registered, answering nothing.
Each registration returns its own release. Releasing the live registrant uncovers the one beneath it, releasing a
shadowed one removes only that one, and calling a release twice does nothing.

Chapter 9 used this for actions: a component that registers an id another holds stands in for it while mounted.
The example's lock is a second registrant of Stoat's Paint:

```ts
--8<-- "stoat/src/steps/49-registry/lock.ts"
```

While Lock Paint is checked, the app mounts a component that calls `useAction(LOCKED_PAINT)` and draws nothing.
Stoat's Paint is still registered beneath it. Everything that finds the action by id finds the lock: the button reads
its glyph, its label, and its refusal, and `registry.trigger('stoat.paint')` asks its `enabled` and runs nothing.
Clearing Lock Paint unmounts the component, its release runs, and Stoat's Paint is live again without being registered
a second time.

Three rules order a stack:

- **Rank before age.** A registrant goes over every one of its rank or lower and under every one ranked higher, at
  rank 0 unless it says otherwise. Chapter 10's dep sources use this: the canvas's at rank 0, its presets'
  components at 1, and its children at 2, so a child covers the canvas whichever mounted first.
- **A fallback is meant to be covered.** The kit registers its built-in paint kinds, markers, and outlines as
  fallbacks, so a registration over one is an override.
- **Anything else is a clash.** A registration over a different value of the same rank that is not a fallback still
  goes live, and a development build warns once. The actions and dep registries never warn: they are **layered**,
  meaning that covering is what they are for.

Shadowing also happens between scopes. A lookup starts at the active scope and walks out to the root (Chapter 15),
so an action a canvas registers under an id the root also holds wins while that canvas is active, and the root's
answers everywhere else.

Two calls on the actions registry remove an action without its release, and neither is how a component undoes its
own registration. `unregister(id)` drops every registrant of the id: the action should not exist. `mute(id)` lists the
id as absent in one scope and the scopes below it, while it stays registered elsewhere: the action is not for here.

A canvas's tools do not stack. They are a fixed table, built again when what goes into it changes. The `tools` prop
the example's Hand tool box sets is a patch over that table (Chapter 16): `false` leaves a tool the canvas offers out,
`true` puts it back, and a `Tool` under an id already held replaces that one in place. Nothing is shadowed, so
nothing is uncovered.

## Reflection

A registry that only answers lookups cannot be shown. Every registry built on `@weasel-js/registry` hands out a
**reflection**, its read-only face, so a debug panel or a conflict check walks any of them the same way:

| Member | Answers |
|---|---|
| `get(key)`, `has(key)` | The live value, and whether the key holds one. |
| `entries()` | Every key's entry, in the order keys were first registered: the `key`, the live `value`, who registered it (`source`), and `shadowed`, the registrants beneath it. The same frozen array until the next change. |
| `subscribe(listener)` | Calls `listener` after every change. Returns the unsubscribe. |
| `getVersion()` | A number that advances on every change. |
| `name` | What the registry holds, in a few words: `'actions'`, `'paint kinds'`. |

`subscribe` with `entries` is the pair React's `useSyncExternalStore` takes, so a component showing a registry renders
again when it changes and at no other time. The inspector's reader is that one call:

```ts
--8<-- "stoat/src/steps/49-registry/reflect.ts:use-entries"
```

Readers do three things with a registry: **list** what it holds, **subscribe** to hear when that changes, and
**describe** an entry in words a person reads. Each registry answers a list from where it sits, so the inspector
reads several:

```ts
--8<-- "stoat/src/steps/49-registry/reflect.ts:use-registry-rows"
```

- **The actions registry**, from beside the canvas, is the root's. `list()` answers every action reachable from the
  active scope out to the root, each resolved to its live registrant, and `subscribe` hears a registration anywhere
  in the tree (Chapter 9). Its `reflection` holds only what was registered at the root itself, shadowed registrants
  included, which is where the inspector finds what the lock covers.
- **The `inspection` dep** is how a canvas describes itself to whatever inspects it. `<SceneCanvas>` sources it in its
  scope, and a dep read from the root finds it in the active scope (Chapter 15). It answers the canvas's tools, the
  always-on entries its presets brought, its own actions registry, and its dep registry, and its `subscribe` says
  which of those changed. Chapter 50's devtools read a canvas through it.
- **`useScopedTools()`** answers the tools the canvas published (Chapter 16): `registry`, every tool by id, and
  `ambient`, the entries that are always on. Both keep their identity while unchanged, so the rows built from them
  are memoized on them.

A dep registry lists too: `list()` answers every name a read from there would find, with how many scopes out its
live source sits (`depth`) and how many sources that scope stacks under the name (`stacked`).

Describing turns an entry into words. A tool and an action carry their own (`presentation.label`, `label`). A
binding is a spec, and `routesForSpec(spec)`, from `@weasel-js/core/routing`, writes it as the routes of Chapter 12,
one for each alternative it answers to, such as Delete and Backspace. For a spec the grammar cannot write, it
answers nothing, and the inspector shows the spec's kind. The kit's own readers are built the same way:

| Reader | Reads | Through |
|---|---|---|
| The tool palette (Chapter 16) | A canvas's tools, and the keys that activate them | `useScopedTools()` |
| A menu bar and a context menu (Chapter 28) | The actions its rows name, as a title opens | The actions registry around it |
| The command palette (Chapter 28) | Every action that runs at once, with its keys and refusals | `registry.list()` as it opens, and again on each change while open |
| The shortcut sheet (Chapters 15 and 28) | Every key in force | `describeShortcuts(registry.list(), { tools })` |
| Devtools (Chapter 50) | A canvas's tools, entries, actions, and deps | The `inspection` dep |

None of them keeps a copy, so a registration made anywhere reaches all of them.
[Registries](reference/02-foundations/03-registries.md) has the store's every member, and
[Reflection](reference/05-input/12-tools.md#reflection) the readers for tools.

## Isolation

Two canvases under one `<WeaselProvider>` share its root: Chapter 15's overview reached Stoat's Add box through it,
while each canvas kept its own actions in a scope of its own. Two separate apps on one page, such as two examples on
a page of documentation, need more: one app's toolbar must not drive the other's canvas, and a command one registers
at its root must not show in the other's command palette.

`<WeaselProvider isolate>` mounts each provider it holds anew instead of joining one already in scope: the actions,
the deps, the active tool, the selection, the pointer, and the tools slot. Isolated providers share nothing, and a
toolbar outside both drives neither. labkit wraps each trial of a lab (Chapter 33) this way. Glyphs are left alone,
since icons are the app's: a `WeaselProvider` or an `IconRegistryScope` handed `icons` mounts a registry of its own,
and otherwise joins the one in scope.

The other scopes keep hosts apart by where a registration is made:

| To keep it to one | Register it in | Not in |
|---|---|---|
| Scene's painters | `nodeShapesOf(scene)` | `registerNodeShape`, which reaches every scene |
| Scene's op factories | A `createOpRegistry()` passed as the scene's `opRegistry` option | `registerOpFactory`, which is shared by every host that names no registry |
| Canvas's content handlers | Its `ingestion.handlers` | `registerContentHandler`, which reaches every canvas |

A canvas's tools, routing traits, preset claims, and layers are its own already.

## The example

The app is a palette and a bar of switches over the canvas and the inspector:

```tsx
--8<-- "stoat/src/steps/49-registry/Registry.tsx:registry-app"
```

The canvas runs `presets.draw` and Stoat's preset, as step 47's canvases do, so it holds the kit's actions and tools
and Stoat's box tool, connectors, labels, and charts. Stoat's Paint is registered at the root, with the color it
reads by name, as Chapter 10 registered it. The two switches reach two different rules: Hand tool rebuilds the
canvas's fixed table of tools, and Lock Paint stacks a registrant over Paint. The inspector is `RegistryPanel`, a
`SidebarPanel` holding the kit's tabs, each tab a kit `ItemList` of rows from `useRegistryRows`. It takes no props:
nothing about the app is passed to it, so every row it shows came from the engine. A `ContextMenuHost` draws the
context menus Stoat's preset declares, as Chapter 28's did; a row naming an action this example does not register,
such as Add Box, is left out of the menu.

| File | Holds |
|---|---|
| `Registry.tsx` | The theme and the kit's providers, the canvas, Paint, the switches, the lock's component, the seam, and the menu host. |
| `lock.ts` | The second registrant of Paint. |
| `reflect.ts` | `useRegistryRows`: the reads, and the rows built from them. |
| `RegistryPanel.tsx` | The tabs, and a list for each. |
| `Registry.css` | The layout, in the theme's tokens. The inspector's width is the seam's, carried in a custom property. |

An action's row notes the scope that holds it, `canvas` or `root`, and the labels of the registrants it covers. One
live at the canvas covers the root's registrants for its id too, the root's live one included, since that one answers
again once the canvas lets go. A tool's notes whether it is active, and an always-on entry says so. A binding's row is its route, the action it
runs, and the tool, entry, or action that declares it, marked inactive while it is not live: a tool's bindings are
live only while it is the active tool or held on its key. `liveScope` is the rule the dispatcher itself asks. That
covers the tools' bindings and the always-on entries', each action's own, and those of the entries the presets'
behaviors bring, such as moving and resizing, which the published tools leave out and the `inspection` dep holds.

From step 47 it imports, unchanged, `createFirstScene` from `document.ts`, `stoatPreset` from `preset.ts`,
`paintAction` from `paint.ts`, `STOAT_TOOLS` from `tools.ts`, `ActionButton`, `AvoidRouting` from `diagram.ts`, the
glyphs from `icons.ts`, and the theme from `theme.ts`. From step 37 it imports `useSplit`, which fits the inspector
beside the canvas. It keeps nothing between visits.

## Testing the step

```tsx
--8<-- "stoat/src/steps/49-registry/Registry.browser.test.tsx"
```

The test mounts the app under a provider of its own, beside a probe that reads the same registries the inspector
reads, so every expected row comes from the engine and none from a list written in the test. The first test pins
that the Actions tab shows exactly what `list()` answers, in its order, before and after an action is registered
and released from outside the app. The second checks Lock Paint against the root's reflection: the lock's label
while it is live, Paint beneath it, and Paint again once it is released. The third pins the Tools tab to the
canvas's published tools, and that clearing Hand tool takes the hand out of both the tools and the bindings. The
fourth moves from Select to the hand, and "inactive" moves the other way. The last sends the seam to each end in a
narrow frame and finds the canvas and the inspector inside it. It runs in a real browser because the canvas, its
presets, and the kit's tabs mount there as they do in the page.
