# 29. Modes and capabilities

Most nontrivial creative apps simply have too many controls and options for all of them to be active at once.
Weasel supports **modes**: named contexts that say which tools and actions may run, what the canvas dims, and how
edits land in history. This chapter covers the tags a mode allows, a mode's definition, the machine that enters and
leaves modes, how tools, actions, and chrome follow the active mode, and creating a new custom mode. Its example
leaves Stoat for a small app of its own, and Chapter 30 picks Stoat up again where Chapter 28 left it.

```weasel-embed
chapter: 29
height: 620
```

The example is Chapter 24's two shapes and their connector. Select the connector and it gets resize handles.
Double-click it: the handles go, the shapes dim, and the palette grays out every tool but Anchors and Hand. Press
Escape to leave. Press C, or the **Enter Connect** button, and a port appears on each side of each shape. Drag
from a port to a port of the other shape, more than once, then press Enter to commit or Escape to cancel. The
history list under the canvas shows what each way out leaves behind.

## Capability tags

A mode does not list tools. It lists **capability tags**, and a tool, a contribution, or an action says which tags
it carries. A tag names one thing an entry does, so a mode written today bars a tool written later, as long as the
tool says what it does.

A tag is written `noun.verb`, as a property is: what the entry acts on, then what it does to it. `path.create`
draws paths, and `anchors.edit` moves a path's anchors. The verbs are a closed list (`create`, `select`, `edit`,
`transform`, `sample`, `apply`, `navigate`) and the type checks them, so `path.draw` fails to compile. Nouns are
open. `@weasel-js/modes` ships these tags, among others:

| Tag | Carried by, for example |
|---|---|
| `view.navigate` | The hand tool. Every mode allows every `navigate` tag, and none lists one. |
| `node.select` | The select tool, and select all. |
| `selection.transform` | Move, resize, rotate, nudge, and align. |
| `shape.create` | Chapter 16's box tool, and the kit's shape tools. |
| `path.create` | The pen and the pencil. |
| `text.create` | The text tool. |
| `anchors.edit` | The `anchors` tool. |
| `text.edit` | Nothing the kit ships. |
| `scene.edit` | Delete, group, reorder, and paste. |
| `page.edit` | Nothing the kit ships. Crop mode allows it. |
| `color.sample` | The eyedropper. |
| `fill.apply` | The paint actions. |

An entry may be used while the active mode allows every tag it carries. One refused tag refuses the entry, and an
entry with no tags asks for nothing and runs in every mode.

A mode allows tags by **pattern**: a tag, or one with `*` for a whole half. `path.*` is everything done to paths,
`*.create` is everything that adds nodes, and `*.*` is every tag. Only a mode's `allows` takes patterns; an entry
names the tags it carries.

An app adds a tag by writing one, with a noun of its own under its namespace: the example's is
`stoat:link.create`. Registering the noun with `registerCapabilityNoun` gives it a label for chrome that groups
tags by noun; matching never needs it. The kit's normal mode allows the app's tag without being told, since it bars
only the two tags it names, and a mode that lists what it allows, as the example's own does, has to list it.
[Capability tags](reference/05-input/19-modes-and-capabilities.md#capability-tags) lists what carries each
shipped tag, and has the patterns and the noun registry.

## A mode

A mode is a `ModeDefinition`: data, with no behavior of its own.

| Field | What it says |
|---|---|
| `id`, `label`, `description` | Its name in code, then a name and a sentence for chrome. `modeLabel(mode)` reads the label, or the id when there is none. |
| `kind` | `'soft'` or `'strict'`: how the mode is left, which decides what its edits become on the history. |
| `allows` | What it allows, beside the `navigate` tags: a list of tags and patterns, or `{ except }` for every tag but those. |
| `scoping` | Whether the nodes the app says are out of scope are dimmed and out of the pointer's reach. |
| `workspace` | A tint for the workspace while the mode is on: a color, a gradient, and an intensity. |
| `entry` | How it is entered: a `shortcut`, and for a mode entered by double-clicking a node, the kinds of node. |
| `exit`, `discard` | A soft mode's ways out, each with a `shortcut`: `exit` keeps the session's edits, and `discard` takes them back. |
| `commit`, `cancel` | A strict mode's ways out, each with a `shortcut`. |
| `defaultTool` | The tool the mode starts on. Entering activates it, and leaving restores the tool that was active. |

A **soft** mode is a context the user moves in and out of without deciding anything, as path edit is. A
**strict** mode is a transaction, as a crop is: it is left only by a commit or a cancel. A shortcut is a chord
such as `'Escape'` or `'Mod+Alt+T'`, or a chord for each platform as `{ apple, other }`.

## The shipped modes

| Mode | Kind | Allows | Scoping | Entered by | Left by |
|---|---|---|---|---|---|
| `NORMAL`, id `normal` | soft | Every tag but `anchors.edit` and `text.edit`, an app's own included | No | Leaving any other mode | |
| `PATH_EDIT`, id `path-edit` | soft | `anchors.edit` | Yes | Enter, or a double-click on a path | Escape. On a Mac, Cmd+Escape discards. |
| `FREE_TRANSFORM`, id `free-transform` | strict | `selection.transform` | No | Mod+Alt+T | Enter commits, and Escape cancels. |
| `TEXT_EDIT`, id `text-edit` | soft | `text.edit` | No | A text edit opening | Escape. On a Mac, Cmd+Escape discards. |
| `CROP`, id `crop` | strict | `page.edit`, `path.edit` | No | C | Enter commits, and Escape cancels. |

`DEFAULT_MODES` holds all of them, and an app takes the ones it runs: the example takes path edit and a copy of normal.
[Shipped modes](reference/05-input/19-modes-and-capabilities.md#shipped-modes) has each one's tint and keys.

## The machine

A **mode registry**, from `createModeRegistry({ modes, initial })`, holds the modes and which one is current:
`current()`, `setMode(id)`, `byId(id)`, and `subscribe`. It is the part a canvas and a palette read. A **mode
machine** owns a registry and adds what entering and leaving mean: the node the mode is on, which is the mode's
**target**, and what becomes of the edits made in it. An app with a history drives the machine, never `setMode`.

| Method | What it does |
|---|---|
| `enterMode(id, { targetId })` | Enters a mode from normal, on a node or on `null`. It throws while another mode is open. `enterModeOn(machine, id, targetId)` leaves an open soft mode first. |
| `exitMode()`, `discardMode()` | Leave a soft mode, keeping its edits or taking them back. |
| `commitMode()`, `cancelMode()` | Leave a strict mode, keeping its edits or taking them back. |
| `leaveMode()` | Leaves whichever mode is open, keeping its edits. |
| `getActiveTargetId()` | The node the open mode is on, or `null`. |

Chapter 7 said modes are where an app opens a journal. On entering a mode, the machine opens one on the
history, and the scene sends every edit to it until the mode is left:

| | While the mode is open | Left keeping its edits | Left taking them back |
|---|---|---|---|
| A strict mode, and a soft mode unless told otherwise | Undo and redo step through the session's own edits. The history's entries stay as they were at entry. | One entry, under the mode's label. | No entry, and the document as it was at entry. |
| A soft mode, on a machine made with `journalSoftModes: () => false` | Each edit is its own entry on the history. | The entries stay. | The history is put back where it stood at entry. |

A session with no edits leaves no entry, so entering a mode and leaving it is never an undo step by itself. With a
journal open, `scene.historyEntries()` lists only the entries under it, and `scene.jumpToHistoryIndex` refuses, so the example disables its history list.

In React, `useModeMachine(scene, { modes })` from `@weasel-js/modes/react` makes a machine on the scene's
history, and `useModeId(machine)` re-renders on a change of mode:

```tsx
--8<-- "stoat/src/steps/29-modes/Modes.tsx:mode-machine"
```

The last line is Chapter 24's promise kept. `createMachinePathEditHost(machine)` is a path-edit host that holds no
open path of its own: the open path is the path-edit mode's target, so opening one enters the mode on it, and
leaving the mode closes it. Chapter 24 said each anchor edit is one undo entry. Under a machine that holds while
the path is open, and once the mode is left the whole session is one entry, "Path Edit". `usePathEditMode(scene)`
from `@weasel-js/path-tools` makes both, for an app whose only mode is path edit.
[The mode machine](reference/05-input/19-modes-and-capabilities.md#the-mode-machine) has the rest.

## Eligibility

`<SceneCanvas modes={registry}>` is what makes a canvas follow the mode. Each kind of entry says what it does in
its own place, and the canvas reads all of them against the active mode:

| Entry | Where its tags are | In a mode that does not allow them |
|---|---|---|
| A tool | `capabilities` on its definition (Chapter 16) | Its bindings are dead, its overlay is not drawn, and its activation key does nothing. |
| A contribution | `eligibility.capabilities` (Chapter 17) | The same. A tool's tags end up here too: `defineTool` moves them. |
| An action | An `eligible` rule, such as `{ capability: 'scene.edit' }` (Chapters 9 and 13) | No binding reaches it, and a button that asks first is disabled. |
| Selection chrome | A visibility rule (Chapter 18) | It is neither drawn nor hit. |

The kit's own rules name tags and never mode ids. Move asks for `selection.transform`, delete for `scene.edit`,
and the selection's resize and rotate handles are chrome whose rule asks for `selection.transform`. That is why
the handles go while a path is open, and why a mode the kit has never heard of bars all three by leaving their
tags out. A rule can name a mode where an action belongs to exactly one: the double-click that opens a path is
`eligible: { mode: 'normal' }`.

Chrome outside the canvas asks the registry. Given `modeRegistry`, the kit's `ToolPalette` grays out each tool the
mode bars, or leaves it out with `ineligible="hide"`. For chrome of an app's own, `isToolEligible(registry,
tool)` answers for a mounted tool or its definition, and `isContributionEligible` for any other contribution. The
example's tool carries the app's tag:

```ts
--8<-- "stoat/src/steps/29-modes/connect.ts:connector-tool"
```

## Decorations and scoping

A **mode decoration** is a painter that belongs to a mode, not to a tool: it runs on every paint while its mode
is on, whichever tool is active. `createModeDecorations({ registry })` keeps the painters, `register(modeId,
painter)` adds one, and `createModeDecorationLayer(decorations)` is the layer, which `<SceneCanvas
decorationLayer>` draws above the scene. A painter returns Chapter 4's draw commands in world coordinates.

**Scoping** is how a mode with `scoping` on dims and shuts out the rest of the document.
`createScopingDim({ registry, getTargetIds })` computes no scope itself: `getTargetIds` is the app's, and returns
the ids in scope. Its `alphaFor(id)` and `isPointerInteractive(id)` go to the canvas props of the same names. A
node out of scope is drawn at 30% (`dimAlpha` changes that) and picks pass through it. In a mode without `scoping`
every node is lit and reachable, so the lookup stays wired in every mode. The canvas repaints on it through
`redrawOn`.

The **workspace tint** is `createWorkspaceTintLayer({ registry })`, a layer that paints the active mode's
`workspace` color. The example puts it under the scene, and
[Decorations and scoping](reference/05-input/19-modes-and-capabilities.md#decorations-and-scoping) has every option
of all three:

```tsx
--8<-- "stoat/src/steps/29-modes/Modes.tsx:scoping"
```

## Adding a new mode

The example's mode joins ports. Its file holds the app's tag and registers its noun, then the tool's id, the mode, its own normal mode, and the machine's modes:

```ts
--8<-- "stoat/src/steps/29-modes/modeDefs.ts:connects-ports"
```

The mode is strict because a round of connecting is one piece of work, to keep or to throw away. It allows the
app's tag and none of the kit's, so select, move, delete, the pen, and path edit are all barred without the
definition naming any of them. It starts on the connector tool, and leaving it brings back the tool that was
active. A registry freezes each definition as it takes it, and a machine needs a mode with the id `normal`.

The kit's normal mode would let the connector tool run too, since it allows every tag it does not bar. The example
wants ports joined only inside a round of connecting, so its normal is a copy of the kit's that bars
`stoat:link.create` beside anchor and text editing. An app whose own tool belongs everywhere leaves normal alone.

A definition declares keys, and something has to bind them. `createModeMachineShortcuts(machine, { target })`
returns a contribution for `<SceneCanvas ambient>` with one action for each key the modes declare, named
`mode.<id>.<role>` and labeled for a menu: `mode.connect.entry` is "Enter Connect", and `mode.connect.cancel` is
"Cancel Connect". Each is live only in the mode it acts on, and an entry key only from normal. `target(id)` says
what a mode entered by its key acts on: a node id, `null` for a mode that takes no target, or `undefined` when
the mode cannot be entered now, as path edit cannot without one path selected.

```tsx
--8<-- "stoat/src/steps/29-modes/Modes.tsx:mode-keys"
```

These are registered actions, so the example's buttons are Chapter 9's `ActionButton`, each naming one by id and
disabled while its mode is not the one to act on. The kit gives these actions no glyph, so each button passes its
own, and the action's label names it in the tooltip. An exit or cancel key pressed while a tool other than the
mode's `defaultTool` is active goes back to that tool, and the next press leaves.
[Mode shortcuts](reference/05-input/19-modes-and-capabilities.md#mode-shortcuts) has the order these keys are tried
in beside a tool's own.

## The example

The example is a side example: a step of its own, off the line of Stoat, that the next chapter does not build on.
`document.ts` holds Chapter 24's scene, `modeDefs.ts` the tag and the mode, `connect.ts` the action, the tool, and
their preset, `ports.ts` where the ports are, and `scope.ts` what each mode leaves in scope. `Modes.tsx` mounts
them, with the status strip of `ModeReadout.tsx` and the history list of `HistoryPanel.tsx`.

`document.ts` marks a connector with `connector: true` in its data, the opening one and each one connect mode adds, and
the count in the status strip reads that mark. A missing fill would not tell a connector from an open path drawn with
the pen.

A port is not a node. Every shape with a fill, connectors aside, offers one at the middle of each side of its box, computed from
where the shape is drawn now, so the document holds nothing that normal mode would have to hide:

```ts
--8<-- "stoat/src/steps/29-modes/ports.ts:ports-of"
```

Connect mode's decoration is `portCommands`, so the ports are on screen exactly while the mode is. Its scope is
the shapes that have ports, so the connectors dim, and in path edit the scope is the open path:

```ts
--8<-- "stoat/src/steps/29-modes/scope.ts:create-scope"
```

The action is Chapter 14's ongoing form. It declines a drag that does not start on a port, by returning an empty
handle. While the drag runs, its overlay takes the nearest port of another shape, and on release there it adds
one path node from port to port:

```ts
--8<-- "stoat/src/steps/29-modes/connect.ts:connect-action"
```

A port is found by distance and not by a pick, because a port is not in the scene for a pick to find. The
connector stays where it was drawn when a shape moves, and Chapter 25's followers are how one would hold on. The
action knows nothing of journals: `scene.batch` records one edit, and the scene sends it to the open mode's
journal. The canvas takes the registry, the host, the keys, and the layers:

```tsx
--8<-- "stoat/src/steps/29-modes/Modes.tsx:mode-bar"
```

## Testing the step

```tsx
--8<-- "stoat/src/steps/29-modes/Modes.browser.test.tsx"
```

The first test pins a shipped mode: a double-click on the connector puts the machine in path edit, the palette
bars Select, Pen, and Connector, the box dims, and the pixel a resize handle covered is bare until the mode is
left, which adds no history entry. The second pins the example's mode: the ports are painted, the connector dims
while the box stays lit, two drags add two connectors with the undo stack unchanged, a commit lands one entry
named "Connect", and one undo takes both back. The third pins the cancel. The rest pin the
history list, disabled while a mode is open and in reach in a short frame, and the count, which neither an open pen
path nor a group changes. The tests read the mode, the count, and
the history from the page, and pixels only for what is only painted. They run in a real browser because the
canvas needs WebGL and the dispatcher measures real pointer events.
