---
packages: [routing, core, editing, path-tools]
---

# 5.12 Tools

A **tool** is a declarative shell: a list of bindings that are live while it holds the canvas's **active slot**
or while its **hotkey** is held, plus what a palette shows for it. It handles no input itself. The dispatcher
owns the gesture, and the action a binding names owns the preview and the commit, so a tool is mostly
`bindings`. A `Tool` is a `Contribution` that can hold focus: `isTool(entry)` is true when its eligibility
declares `focus` or `offhand`.

`@weasel-js/routing`'s root, which needs no React, carries the tool types, authoring (`defineTool`, `toolGaps`,
`isTool`), the tool-set functions, tool options and their step actions, the mode-default helpers, the shortcut
readers, and the route reflection. The hooks and providers are in `@weasel-js/routing/react` (React is
routing's optional peer, `>=18`): `useTools`, `alwaysOn`, `ToolsScope`, `usePublishTools`, `useScopedTools`,
`useToolOptionValues`, `useToolOptionParams`, `useCanvasToolOptionValues`, `useToolOptionTunings`, and the
active-tool context.

`@weasel-js/core` re-exports from its root `defineTool`, `useTools` (typed for `RenderLayer` overlays), the
tool-set and tool-option functions, `describeShortcuts`, and the active-tool context, and adds `useKeybindings`,
the hand tool (`useHandTool`, `createDragPanContribution`, `createMiddleDragPanContribution`), `THROUGH_CHROME`,
`VIEW_TOOLS`, and the `<SceneCanvas>` tool props. Core's `Tool`, `ToolDef`, `ToolsApi`, and `UseToolsOptions`
are routing's with the overlay bound to `RenderLayer<unknown>`. Its `/routing` subpath carries the route
reflection. React is a required peer of core. `@weasel-js/editing` ships the rect, polygon, and other shape and
selection tools and their sets; `@weasel-js/path-tools` ships the path tools. Both take React as a required peer.

Actions are [§5.3](03-actions.md); bindings, their options, and the conflict check,
[§5.5](05-bindings.md); the dispatcher's tiers, [§5.6](06-the-dispatcher.md); tool keys
(`tool.activate`, `tool.offhand`) and shortcut chips, [§5.9](09-keys.md#tool-keys); the active-tool context
and which canvas owns a tool, [§5.10](10-input-scopes.md#the-active-tool-in-a-tree); keymaps,
[§5.11](11-keymaps.md); cursors, [§5.17](17-cursors.md); contributions in general,
[§5.13](13-contributions.md); presets, [§5.14](14-presets.md); modes,
[§5.19](19-modes-and-capabilities.md); the shape tools,
[§6.6](../06-editing/06-making-shapes.md); shared tool options and brushes,
[§6.15](../06-editing/15-brushes-and-tool-options.md); the prefs schema options are declared in,
[§12.1](../12-settings/01-schemas.md). The guide teaches tools in
[Chapter 16](../../16-tools.md).

## `ToolDef` and `defineTool`

```ts
function defineTool<TOverlay = KernelOverlay>(def: ToolDef<TOverlay>): Tool<TOverlay>
```

| `ToolDef` field | Shape | Default | Meaning |
|---|---|---|---|
| `id` | `string` | | The tool's id. |
| `bindings` | `GestureBinding[]` | none | The tool's whole input surface: live at the `'active'` tier while it is the active tool, at `'hotkey'` while held. |
| `actions` | `Action[]` | none | Actions the tool owns, registered while it is in the tools registry: polygon's `polygon.adjustSides`. |
| `keybinding` | `ToolKeybinding` | none | The key that makes it active, bound to `tool.activate` ([§5.9](09-keys.md#tool-keys)). |
| `hotkey` | `HotkeyTrigger` | none | Held-key trigger: `'space'`, `'alt'`, `'ctrl'`, `'meta'`, `'shift'`, or any `KeyboardEvent.key`. Carried onto `eligibility.offhand`. |
| `capabilities` | `CapabilityTag[]` | none | Carried onto `eligibility.capabilities`: a mode that does not allow them bars the tool. |
| `options` | `ToolOptionsSpec` | none | Settings its user adjusts while it is active ("Tool options", below). |
| `hides` | `readonly string[]` | none | Chrome ids (`'selection.resize-handles'`) hidden, and not hit-tested, while it is the active tool. |
| `menus` | `MenuDef[]` | none | Menus it adds while active. |
| `presentation` | `ToolPresentation` | none | What a palette shows. |
| `cursor` | `CursorSpec | (() => CursorSpec)` | `''` | The tool's cursor, read while input routes to it. |
| `onActivate`, `onDeactivate` | `() => void` | none | Lifecycle hooks ("Lifecycle", below). |
| `overlay` | `TOverlay | TOverlay[]` | none | Layers drawn while the tool occupies any slot. Gate on state inside `draw`; the kit does not swap layers mid-gesture. |
| `overlayPosition` | `OverlayPosition` | `'top'` | `'top'`, `'before-selection'`, or `'after-selection'`. |
| `hookName` | `string` | none | The export that builds the tool (`'useHandTool'`), for inspectors. Never load-bearing. |

What `defineTool` does:

- **Validates the id**, throwing for an empty id, one starting with a reserved sigil (`RESERVED_ID_PREFIXES`),
  one equal to a reserved phase keyword (`RESERVED_ID_NAMES`), one holding `,`, `[`, or `]`, and one with edge
  whitespace. A `:` is allowed.
- **Throws for a tool with `options` whose id is `shared` or starts with `shared.`**: shared options are kept
  under that owner.
- **Appends the option step actions and bindings** to `actions` and `bindings` when `options` names a `size` or
  `strength` ("Step actions", below).
- **Builds the `Tool`**: `eligibility` is `{ focus: true, capabilities, offhand: hotkey }`; `cursor` becomes a
  function returning the spec, `''` when none was given; `def` keeps the authored `ToolDef` for reflection.

Beyond `Contribution`, a `Tool` carries `keybinding`, `options`, `hides`, `cursor`, `onActivate`, and
`onDeactivate`; its `def` is typed `unknown`, so read it as `Partial<ToolDef>`. `AnyTool` is `Tool<any>`, for
registries that never read the overlay. `ToolSlot` is `'hotkey' | 'active' | 'ambient'`. `ToolModifiers` is
`ModifierState`.

| `ToolPresentation` field | Meaning |
|---|---|
| `label` | Shown name; falls back to `id`. |
| `description` | One sentence; a palette's tooltip reads it in place of the label. |
| `icon` | `IconSpec`, by qualified name. |
| `group` | Palette grouping key; tools sharing one render together, separated from other groups. |
| `hide` | Kept off palettes; still registered and selectable by id. For a tool that is only held. |

`ToolKeybinding` is `{ key: string | readonly string[]; mod?: boolean; alt?: boolean; shift?: boolean | 'optional' }`,
each modifier `false` by default; its full reading is [§5.9](09-keys.md#tool-keys).

### Lifecycle

The dispatcher (`useGestureDispatcher`) runs each tool's hooks around the time it is live: holding the active
slot or sitting on the hotkey stack.

- **`onActivate`** fires when the tool becomes live in either slot while it held neither; **`onDeactivate`**
  when it stops being live in both, or the canvas unmounts. A hook receives nothing: close over what it needs.
- **Switching tools cancels every gesture in flight** on the canvas's dispatchers (`cancelAll('cancel')`) and
  ends the last operation's tie to the tool. That runs after the outgoing tools' `onDeactivate` and before the
  incoming ones' `onActivate`. It does not run when an empty slot is first filled.
- **A tool redefined with other hooks** ends the old and starts the new. A hook that throws is logged and does
  not stop the others.

## The active tool { .react }

```ts
function useTools<TOverlay = KernelOverlay>(opts: UseToolsOptions<TOverlay>): ToolsApi<TOverlay>
```

`useTools` manages one canvas's active slot and hotkey slot over `useContributions`. It needs a tool node in
scope (`<ActiveToolContextProvider>`, `<InputScope>`, `<WeaselProvider>`, or `<SceneCanvas>`), since the state
lives there ([§5.10](10-input-scopes.md#the-active-tool-in-a-tree)).

| `UseToolsOptions` field | Default | Meaning |
|---|---|---|
| `registry` | | `Record<string, Tool>`: tools eligible for the active or hotkey slot. |
| `active` | `null` | The tool the slot starts on. `null` or absent: no active tool. |
| `ambient` | none | Always-on entries, tools or other contributions, live under any active tool. |
| `modes` | none | The modes the canvas can be in. A mode's `defaultTool` becomes active as the mode is entered. |

| `ToolsApi` member | Meaning |
|---|---|
| `active` | The active tool's id, or `null`. |
| `activeNow()` | `active` as it is at the call: a `setActive` earlier in the same event shows here. |
| `setActive(id)` | Sets the slot, or clears it with `null`. Throws for an id not in `registry`. The dispatcher cancels any gesture in flight. |
| `routed` | The tool input routes to and whose cursor shows: the newest held tool the active mode allows, else the active tool if the mode allows it, else `null`. |
| `routedNow()` | `routed` as it is at the call: a `setActive` or a mode change earlier in the same event shows here. |
| `hotkeyEngaged` | The newest tool of this registry on the hotkey stack, or `null`. |
| `hotkeyStack` | Every held tool id, oldest first, as the dispatcher walks it, of any slot and not narrowed to this registry. |
| `engageHotkey(id)` | Pushes a hold of `id`. Throws for an id not in `registry`. |
| `disengageHotkey()` | Releases the newest hold this api made; with none, releases nothing, so a tool held on its key stays held. |
| `ambient` | Every always-on entry, in registration order. |
| `registry` | The registry, holding the objects the caller passed unless their eligibility had to be restated. |
| `shortcuts` | `ToolShortcuts`: each tool's activation keys as `tool.activate` binds them in scope, overrides applied ([§5.9](09-keys.md#showing-shortcuts)). |
| `has(id)` | Whether `id` is in `registry` or `ambient`. |
| `getActiveOverlays(position?)` | Overlays of live entries declaring `position`: active, then hotkey, then ambient. An entry the mode bars draws none. |

Rules that bite:

- **First mount wins.** `active` seeds the slot only if the tool node's slot is unseeded; a later mount keeps what
  the node holds. An `active` not in `registry` throws on mount; later renders do not check it.
- **A registry key must be its tool's id**, or `useTools` throws. Two different objects with one id, across
  `registry` and `ambient`, throw; the same object in both is one entry, live in each slot either copy declares.
- **Slots are declared on the entry.** A registry tool gets `focus: true`, an ambient one `always: true`, and
  either gets `offhand` from its `def.hotkey`; a tool already declaring them is passed through unchanged.
- **Identity is kept by content**: a registry or ambient list rebuilt each render as a literal does not rebuild
  the routing while every tool is the same object under the same key in the same order.
- **Holds outlive no canvas.** Unmounting releases every hold this api made, newest first.
- **No active tool is a working state.** With `active: null` the canvas routes ambient and hotkey bindings
  alone.

`alwaysOn(entry)` returns `entry` declared `always: true`, as `useTools` declares its `ambient` entries: for a
host routing an always-on entry without `useTools`. An entry declaring `claimed` keeps it, without `always`.

### Modes and the default tool

With `modes`, entering a mode whose `defaultTool` names a registry tool makes it active, and leaving that mode
restores the tool active at entry. A mode already active on mount counts as entered then. A default tool that
registers after its mode was entered is activated as it registers, and if the tool active at entry is gone when the
mode is left, the tool the default replaced comes back instead.

`returnToModeDefault(deps)` makes the active mode's default tool active when another tool holds the slot, and
returns whether it did; `modeDefaultToReturnTo(deps)` returns that target without acting, or `null`. Both read
the `activeTool` and `modeDefaultTool` deps, which the calling action must require. A key that leaves a mode
calls it first, so one press returns to the mode's tool and the next leaves the mode. `<SceneCanvas>` sources
`modeDefaultTool` from its `modes` and registry tools.

### Escape's return target

`useKeybindings(tools, opts)` (core) registers `tool.activate` from every tool's `keybinding` and
`tool.resetToDefault`, Escape back to the default tool at the ambient tier ([§5.9](09-keys.md#tool-keys)).

| `UseKeybindingsOptions` field | Default | Meaning |
|---|---|---|
| `enabled` | `true` | `false` wires nothing. |
| `defaultTool` | the active tool when the hook was first enabled for the `tools` it holds | Where Escape returns. `null`: Escape does not change tools. A replaced `ToolsApi` (a tools takeover) has a default of its own. |
| `modes` | none | Refuses a key, and Escape's return, for a tool whose `eligibility.capabilities` the active mode does not allow. |

Escape's return declines, so the key goes on, when the target is not in the tools, is already active, or is
barred. `tool.activate` is registered even when no tool declares a key, so a toolbar can still trigger it. A
registry with no tools registers neither action. `tool.offhand` is registered by `useTools` itself
(through `useContributions`), from each entry's `eligibility.offhand`.

### Publishing a canvas's tools

`<ToolsScope isolate?>` mounts a slot for canvas tools: always with `isolate`, otherwise only where none is in
scope. `usePublishTools(tools)` publishes a `ToolsApi` into it while mounted, and `useScopedTools()` reads it,
`null` until a canvas in scope mounts. Where several canvases publish, the newest still mounted wins.
`<SceneCanvas>` publishes its tools, so a palette inside or beside it calls `useScopedTools()`.

## Reference tools

The three tools to read first when writing one.

| | Hand | Rectangle | Polygon |
|---|---|---|---|
| Built by | `useHandTool(opts?)`, core | `createRectTool(opts?)`, `useRectTool(opts?)`, editing | `createPolygonTool(opts?)`, `usePolygonTool(opts?)`, editing |
| `id`, key | `hand`, H | `rect`, R | `polygon`, G |
| `hotkey` | `'space'` | none | none |
| `capabilities` | `['view.navigate']` | `['shape.create']` | `['shape.create']` |
| `presentation.group` | `view` | `shape` | `shape` |
| `cursor` | `'grab'` | crosshair with a `rect` mark | crosshair with a `polygon` mark |
| `options` | none | `RECT_TOOL_OPTIONS`: fill, stroke, stroke width | `POLYGON_TOOL_OPTIONS`: the same, fill rule, and its insert params (`sides`) |
| `actions` | none | none | `polygon.adjustSides` |

**The hand** has one binding: a `drag` with `target: THROUGH_CHROME` and any modifiers (`ANY_MODS`) to
`viewport.dragPan`, id `hand.drag`, its params a thunk reading `axis` (`'both'`, `'x'`, or `'y'`; default
`'both'`) and `inertia` (`true`, `InertiaOptions`, or absent for none) from the latest options, so passing them
inline does not mint a new tool. `viewport.dragPan` owns the gesture, the view writes, and the grabbing cursor.
`THROUGH_CHROME` targets whatever is under the press except UI floating over the canvas, so the hand stays a
candidate under an exclusive claim.

**The rectangle** binds a `drag` (mods `INSERT_DRAG_MODS`) to `insert` with `params: { kind: 'rect' }`, id
`rect.drag`, and `INSERT_REPOSITION_BINDING` (Space held while engaged, `insert.reposition`). `insertAction`
owns the preview and commits through the `insert` dep; a custom node is a factory on that dep
(`<SceneCanvas insertNodeFactories>`), never a different tool. Both editing builders take
`InsertToolOptions`: `behaviors` (insert behaviors, added to the binding's `opts.behaviors`) and `share` (laid
over the tool's option shares). Keep both stable: a new array or object rebuilds the tool.

**The polygon** adds what a tool with its own state needs:

- **Owned actions on the def.** `polygon.adjustSides` is in `actions`, not registered by the hook with
  `useAction`: a tool hook may run above the `<ActionsProvider>`, where `useAction` registers nothing.
- **State read late.** The side count is a tool option read when the insert runs, on every preview frame and at
  commit, so a change mid-drag reaches both. ArrowUp and ArrowDown (`polygon.moreSides`, `polygon.fewerSides`,
  `params: { delta }`) and a wheel while engaged (`polygon.wheelSides`) step it; Shift+wheel while engaged
  rotates the shape (`insert.rotate`). As active-tier bindings the arrows outrank the ambient nudge.
- **`sides`** (default 6, 3 to 32) sets the option's default; `label` defaults to `'Polygon'`.
  `createPolygonTool` takes `onCountChange`, called after a side change; `usePolygonTool` re-renders its caller
  then.

## Mounting tools

### On `<SceneCanvas>` { .react }

| Prop | Shape | Default | Meaning |
|---|---|---|---|
| `tools` | `ToolsApi | Record<string, Tool | true | false>` | none | A patch over the canvas's own registry, or a whole `ToolsApi` that takes it over. |
| `defaultTools` | `readonly ToolEntry<BuiltinToolId | (string & {})>[]` | none | Offered tools to mount, by id or set (`['rect']`, `SHAPE_TOOLS`, `withoutTools(...)`). |
| `defaultActiveTool` | `string` | `'select'` when registered, else none | The slot's first tool. |
| `ambient` | `Contribution[]` | none | Always-on entries beside the tools. |
| `toolOptions` | `SceneCanvasToolOptions` | none | Options for offered tools, by tool (`lasso.mode`, `insert.behaviors`), handed to every preset's `build`. Packages add keys by declaration merging. |
| `toolOptionValues` | `ToolOptionValues` | a store held in memory | Where the tools' option values are kept, published as the `toolOptionValues` dep. |
| `onToolsCreated` | `(tools: ToolsApi, presetEntries: readonly Contribution[]) => void` | none | Called with the `ToolsApi` the canvas builds or receives, whenever its identity changes, and the entries its presets bring beside those tools, whenever what they bind changes. |
| `enableKeybindings` | `boolean` | `true` | Whether `useKeybindings` runs. |

**The patch form**, per id: `true` mounts the offered tool of that id, as listing it in `defaultTools` does (an
id nothing offers warns in development and is ignored); a `Tool` adds that id or replaces the mounted one in
place; `false` leaves the tool out. **The takeover form** bypasses the canvas's registry: the caller owns the
active slot, `defaultTools` and `defaultActiveTool` are ignored, and the canvas's own always-on entries still
apply unless the takeover holds their ids. Keybindings are wired against whichever `ToolsApi` is in force.

The registry a canvas mounts (`resolveToolRegistry`):

1. Core's built-ins, in `BUILTIN_TOOL_IDS` order: only `hand` (`BuiltinToolId`), built by `useHandTool` with
   `viewport.inertia`. `VIEW_TOOLS` is the set `view` holding it.
2. Tools offered by id: a built-in or a preset `build`'s tool, mounted when `defaultTools`, a `true` in the
   patch, or an enabled preset's `tools` names it.
3. The presets' own tools (a `Tool` in a preset's `tools`), in preset order.
4. Patch tools, replacing a mounted one where it stands, any other appended in patch order.

- **A tool that can insert nothing is left out**: one whose every `insert` binding names a `kind` no factory on
  the canvas builds (a thunked or kindless param keeps it). A patch tool is mounted unchecked.
- **A `defaultActiveTool` left out** of the registry starts the canvas with no tool, with a development warning.
- **A tool brings the actions it binds.** A kit action a preset offers in `toolActions` is registered only when
  a tool or binding on the canvas names it, so `defaultTools={['rect']}` brings `insert` under any preset. Each
  tool's own `actions` and `menus` are registered for as long as it is mounted, and each tool's options tune
  its actions ("Tool options", below).

Editing's presets offer its tools by id and mount them by set:

| Preset | `id` | Does |
|---|---|---|
| `selectToolsOfferedPreset` | `toolkit:select` | Offers `select` (picking with the canvas's pickers and `selectTool` options) and `lasso` (`toolOptions.lasso`). |
| `shapeToolsOfferedPreset` | `toolkit:shape` | Offers `rect`, `ellipse`, `line`, `polygon`, and `star`, each given `toolOptions.insert`. |
| `selectToolsPreset` | `tools:select` | Mounts `SELECT_TOOLS`. |
| `shapeToolsPreset` | `tools:shape` | Mounts `SHAPE_TOOLS`. |

### Outside a canvas

`useTools` with an `<ActiveToolContextProvider>` (or `<InputScope>`) and `useGestureDispatcher` routes a
surface's tools: the dispatcher reads the active tool and hotkey stack and runs the lifecycle. `useTools`
registers `tool.offhand` and nothing else. A host outside `<SceneCanvas>` registers its tools' `actions` in the
`ActionsProvider` itself, calls `useKeybindings(tools)` for their keys, and calls `useToolOptionTunings` and
`useToolOptionValues` for their options.

## Tool sets

A **tool set** names tool ids, never tools, since a tool is built by a hook holding its state: whatever mounts
the set supplies the tool for each id.

| `ToolSet` field | Meaning |
|---|---|
| `id` | The set's id; a palette heading's group. |
| `members` | `readonly (TId | ToolSet<TId>)[]`: ids or nested sets, in palette order. |
| `label` | A shortcut sheet's heading. Absent: the id. |
| `stack` | Its tools share one palette button that opens a menu of them. |

| Function | Returns |
|---|---|
| `toolSet(id, members, options?)` | A set; `options` is `ToolSetOptions`, `{ stack?, label? }`. |
| `isToolSet(entry)` | Whether a `ToolEntry` (an id or a set) is a set. |
| `toolIdsOf(entries)` | Every id named, sets opened in place, each once at its first place. |
| `withoutTools(set, ...omit)` | `set` less the ids `omit` names, id suffixed `-without`; nested sets keep their `stack` and are dropped once empty. |
| `toolStacksOf(entries)` | The ids of each `stack` set at any depth, its own nested sets folded into it. |
| `toolSetHas(set, id)` | Whether `set` names `id` at any depth. |

**Every walk throws for a set that holds itself**, directly or through another, naming the cycle.

| Set | Package | Members |
|---|---|---|
| `VIEW_TOOLS` | core | `hand` |
| `SELECT_TOOLS` | editing | `select`, then the `select` family's shape kinds (the lasso) |
| `SHAPE_TOOLS` | editing | the `shape` family's kinds: rect, ellipse, line, polygon, star |
| `KIT_TOOL_GROUPS` | editing | `[SELECT_TOOLS, VIEW_TOOLS, SHAPE_TOOLS]`, palette order; `TOOL_GROUP_ORDER` is their ids |
| `KIT_TOOLS`, `KIT_TOOL_IDS` | editing | Every kit tool as one set, and its ids opened (`KitToolId`) |
| `PATH_EDIT_TOOLS` | path-tools | `anchors`, `sand`, `tug` |
| `DRAW_TOOLS` | path-tools | `pen`, `pencil`, `spiro` |
| `WARP_TOOLS` | path-tools | `plane`, `cloth`, `pin`; a `stack` |
| `RESHAPE_TOOLS` | path-tools | `girth`, `snip`, `reach`, `knead`, `WARP_TOOLS` |
| `SLICE_TOOLS` | path-tools | `slice` |
| `PATH_TOOLS_TOOLS` | path-tools | `PATH_EDIT_TOOLS`, `DRAW_TOOLS`, `RESHAPE_TOOLS`, `shapeBuilder`, `SLICE_TOOLS` |

A package that ships tools also ships a hook building them all, keyed by id, for the patch form of
`<SceneCanvas tools>`: path-tools' `usePathToolsTools()` returns `Record<PathToolId, Tool>` for every tool in
`PATH_TOOLS_TOOLS`, each its own hook with default options, and `usePathEditTools()` the three in
`PATH_EDIT_TOOLS`. They go beside the `pathTools.pathTools` preset, whose actions they bind. To configure one,
call its hook and lay that tool over the record.

## Tool options

A tool's **options** are the settings its user adjusts while it is active, declared as a prefs group whose
leaves are params of the actions it binds ([§12.1](../12-settings/01-schemas.md)). The host keeps
their values; the canvas tunes the actions from them while the tool is live. Shared keys are
[§6.15](../06-editing/15-brushes-and-tool-options.md); the shape tools' style is
[§6.6](../06-editing/06-making-shapes.md).

| `ToolOptionsSpec` field | Shape | Meaning |
|---|---|---|
| `actionId` | `string | readonly string[]` | The actions the options are params of. A leaf is the param of its key; a leaf in a group, the param nested at its path (`{ tip: { size } }`). |
| `prefs` | `PrefGroup` | The options with their bounds and defaults. |
| `share` | `ToolOptionShare` | For some options, by path, a shared key every tool naming it reads and writes, or `null` for one kept per tool. A group's leaves go with it unless a longer entry names one (`tip.size`), which lifts it out to its own key or keeps it the tool's own. |
| `size` | `ToolOptionStep` | The option `[` and `]` step. |
| `strength` | `ToolOptionStep` | The option Shift+`[` and Shift+`]` step. |

`ToolOptionStep` is `{ option; times?; plus? }`: each step multiplies or divides by `times`, else adds or takes
away `plus`, else the leaf's `step`, else 1.

**Where values live.** `ToolOptionValues` is `{ get(owner), set(owner, key, value), batch?(write), subscribe(listener) }`,
kept by owner: a tool's id, or `SHARED_TOOL_OPTIONS` (`'shared'`). `batchToolOptions(values, write)` makes several
`set`s one change to subscribers, in a store with a `batch`; both stores below have one. `get` is sparse, an option it lacks reading
its default, and returns the same object until one changes. `createToolOptionValues()` keeps them in memory,
a dotted key nested. `prefsToolOptionValues(store, base)` keeps them in a prefs store at
`<base>.<owner>.<key>`, the layout `toolOptionsPrefs(tools, spec?)` builds a schema for: a group per tool with
options of its own, and a `shared` group holding each shared key once, widened to take every tool's values. Give
`spec.base` the same `base`, so an option bounded or shown by another reads it where the schema keeps it.
`toolOptionsPrefs` throws where tools give one shared key different kinds or declare another kind differently,
where the host's default for a shared key is no value a tool takes, and where two tools of one id declare
different options.

| Function | Does |
|---|---|
| `toolOptionSlot(toolId, options, option)` | `{ owner, key }`: where the option is kept, under the tool or its shared key. |
| `toolOptionParams(toolId, options, values)` | Every option's value, held or default, nested by path, a number held inside the bounds it reads from its siblings. |
| `heldToolOptions(toolId, options, values)` | Only the options `values` holds. |
| `setToolOption(toolId, options, values, option, value)` | Writes one option into its slot. |
| `keepToolOptions(toolId, options, values, params)` | Writes each option `params` sets to a new value; a clearable one given `undefined` or `null` is cleared. |
| `shareToolOptions(options, share)` | `options` with `share` laid over its own: what a tool hook's `share` option does. |
| `withToolOptionDefault(options, option, value)` | `options` with that leaf's default made `value`, repaired to its bounds; a value it cannot read keeps the default and warns. |
| `toolOptionActionIds(options)` | `actionId` as a list. |
| `toolOptionLeaf`, `toolOptionNumberLeaf` | The option's leaf, or its leaf when a number. |
| `steppedOption(leaf, value, step, dir)` | `value` one step up (`1`) or down (`-1`), clamped and rounded to the leaf's `step`; an endless end steps to and from infinity. |

**Tuning.** `tuneToolOptions(registry, deps, tools, routed?)` tunes each tool's actions, under every other
tuning, with `toolOptionParams` while that tool is the live one (`routed()`, else the newest held, else the
active), and returns a release. Several tools can bind one action (every shape tool binds `insert`); only the
live tool's options reach it. The tuning shows the live tool's options in the action's last-operation panel,
and a value set there is written back to the tool whose options that run showed. A tool's bindings name none
of its options.

### Step actions

`toolOptionSteps(toolId, toolLabel, options)` returns the actions and bindings `defineTool` appends, each
binding `yields`, each action in group `TOOL_GROUP` (`'tool'`), requiring `activeTool` and `toolOptionValues`,
and `NotApplicable` unless its tool is the live one.

| Action id | Bound to | Moves |
|---|---|---|
| `<id>.grow`, `<id>.shrink` | `]`, `[` (`<action>.key`) | `size` up, down |
| `<id>.raise`, `<id>.lower` | Shift+`]`, Shift+`[` | `strength` up, down |
| `<id>.wheelSize` | Shift+wheel (`<id>.wheelSize.shiftWheel`) | `size`: up grows, down shrinks; `deltaX` when `deltaY` is 0 |

An action exists only when its option names a number leaf. A step its bounds stop writes nothing.
`createWheelSteps()` counts wheel travel as whole steps per key: the first event of a burst steps at once, then
one step per `WHEEL_STEP_PX` (60) of travel, at most `WHEEL_MAX_STEPS` (1000) per event, a rest of
`WHEEL_BURST_MS` (150) or a reversal starting a new burst.

### Hooks { .react }

| Hook | Does |
|---|---|
| `useToolOptionValues(values)` | Publishes `values` as the `toolOptionValues` dep; nothing outside a dep registry. |
| `useCanvasToolOptionValues(values?)` | A canvas's `toolOptionValues` dep: `values`, else a store published beneath it, else one in memory. `<SceneCanvas>` calls it. |
| `useToolOptionParams(tool, values)` | `toolOptionParams` for an options row, re-rendering on any change, a shared one included; `null` for no tool or one without options. |
| `useToolOptionTunings(registry, tools, routed?)` | `tuneToolOptions` while mounted. |

## Reflection

What an inspector, a shortcut sheet, or a lint reads back from tools as data.

| Name | Returns |
|---|---|
| `Tool.def` | The authored `ToolDef`, with `hookName`. |
| `buildRouteRegistry(entries)` | One `RegistryEntry` per binding of each tool or contribution, in the route grammar's terms ([§5.1](01-gestures.md)). |
| `routesForSpec(spec)` | Every route string one spec declares, one per arg alternative; `[]` for a kind the grammar cannot name. |
| `PREDICATE_TARGET` | `'predicate'`: the target a `{ kindOf }` spec reports, which the grammar has no notation for. |
| `findConflicts`, `findScopedConflicts`, `reportRouteConflicts` | Bindings that tie ([§5.5](05-bindings.md#collisions)). `findScopedConflicts` takes `ToolScopes`, since registry tools take turns in the active slot and cannot collide. |
| `toolGaps(tool, registered?)` | What a complete definition lacks, one line each: no `presentation.label`; unless hidden, no `icon`, `group`, or cursor; no `hookName`; no bindings; a binding with no id; a binding naming an action neither the tool owns nor `registered` holds. |
| `describeShortcuts(actions, opts)` | A whole shortcut sheet, tools grouped by set ([§5.9](09-keys.md#showing-shortcuts)). |

`buildRouteRegistry`, `routesForSpec`, `PREDICATE_TARGET`, `findConflicts`, and `reportRouteConflicts` are on
routing's root and core's `/routing` subpath; `findScopedConflicts` and `toolGaps` are routing's only.

## Read from

`packages/routing/src/tools/`: `types.ts`, `routeTypes.ts`, `defineTool.ts`, `useTools.ts`, `toolsScope.tsx`,
`toolSet.ts`, `toolOptions.ts`, `toolOptionPrefs.ts`, `toolOptionSteps.ts`, `tuneToolOptions.ts`,
`useToolOptionValues.ts`, `wheelSteps.ts`, `toolShortcuts.ts`, `useToolShortcuts.ts`, `describeShortcuts.ts`,
`useToolLifecycle.ts`, `useModeDefaultTool.ts`, `returnToModeDefault.ts`, `toolGaps.ts`, and
`routing/index.ts`, `routing/reflection/index.ts`, `registry.ts`, and `conflicts.ts`;
`packages/routing/src/interactions/actions/activeToolContext.tsx` and `toolOffhand.ts`;
`packages/routing/src/contributions/types.ts` and `useContributions.ts`;
`packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx` (the lifecycle);
`packages/routing/src/index.ts`, `src/react.ts`, and `package.json`; `packages/core/src/tools/`: `index.ts`,
`overlayBinding.ts`, `useKeybindings.ts`, `builtin/hand/useHandTool.ts`, `builtin/hand/createDragPanContribution.ts`,
and `builtin/throughChrome.ts`; `packages/core/src/interactions/actions/defaults/toolActivate.ts` and
`toolResetToDefault.ts`; `packages/core/src/canvas/SceneCanvas/SceneCanvas/`: `useSceneCanvasTools.ts`, `builtinToolSets.ts`,
`toolProps.ts`, `toolRegistry.ts`, `useBuiltinTools.ts`, `useCanvasTools.ts`, `useToolKeybindings.ts`,
`useContributionRoles.ts`, and `features.ts` (`FeaturePreset.tools`, `toolActions`, `build`);
`packages/core/src/canvas/deps/modeDefaultTool.ts`; `packages/core/src/barrel/routing.ts` and `renderer.ts`, and
`src/import-shims/routing.ts`; `packages/editing/src/tools/rect/useRectTool.ts`, `tools/polygon/usePolygonTool.tsx`,
`tools/shared/insertToolOptions.ts`, `tools/toolSets.ts`, and `presets/tools.ts`;
`packages/path-tools/src/toolSets.ts` (2026-12-12).

Not yet covered here, and still to be read from the source: how `useContributions` assembles a tool's bindings
into tiers beside ambient entries and keymaps (`assembleEntries`, `scopeBindings`), and the overlay slot a
dispatcher paints a tool's ongoing preview into.
