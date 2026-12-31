---
packages: [modes, core, path-tools]
---

# 5.19 Modes and capabilities

A **mode** is an app-level editing context that narrows which tools and contributions are usable and how the
workspace looks: normal, path edit, free transform, text edit, crop. A tool is never "in" a mode. Each tool or
contribution declares **capability tags**, strings naming what it does as `noun.verb` (`anchors.edit`,
`scene.edit`, `view.navigate`), and a mode lists the tags it allows, or patterns over them. An entry is usable in a mode when the mode allows every one
of its tags. A **mode registry** holds the modes and which one is active; a **mode machine** on top of it enters
and leaves modes and records each mode's edits on a history.

| Import | Carries | React |
|---|---|---|
| `@weasel-js/modes` | The tags and their patterns, the noun registry, `ModeDefinition` and its helpers, the shipped modes, the registry, eligibility, the machine, `enterModeOn`, decorations, and the scoping dim. | No. |
| `@weasel-js/modes/presets/default` | The shipped modes alone: `DEFAULT_MODES`, `defaultModeById`, and each mode constant. The root carries them too. | No. |
| `@weasel-js/modes/react` | `useModeMachine` and `useModeId`. | React is the package's optional peer (`>=18`); only this subpath needs it. |
| `@weasel-js/core` | `<SceneCanvas modes>`, `createModeTriggersContribution`, `createWorkspaceTintLayer`, and `createModeDecorationLayer`. | A required peer. The layers and the contribution need none; `<SceneCanvas>` does. |
| `@weasel-js/routing` | `DEFAULT_ALLOWED_CAPABILITIES`, `createModeShortcutsContribution`, `createModeMachineShortcuts`, and `modeShortcutSpec`. | An optional peer; none of these needs it. |
| `@weasel-js/path-tools` | Path edit as a mode: `usePathEditMode`, `createMachinePathEditHost`, `createPathEditHost`. | A required peer. |

modes depends on `@weasel-js/history`, `@weasel-js/registry`, and `@weasel-js/react`, and is a `base` tier
package: core depends on it.

Tools are [§5.12](12-tools.md), including how a mode's default tool is activated and restored
([§5.12](12-tools.md#the-active-tool)); contributions and their `eligibility` are
[§5.13](13-contributions.md), and an action's `eligible` rule is
[§5.13](13-contributions.md#rules-an-actions-eligible); presets are [§5.14](14-presets.md); keymaps,
[§5.11](11-keymaps.md); input scopes, [§5.10](10-input-scopes.md); mode decorations as chrome,
[§5.15](15-affordances-and-chrome.md#mode-decorations); snapping, [§5.18](18-snapping.md). A mode's journal is
the history's ([§3.13](../03-the-scene/13-history-on-a-scene.md#journals-over-a-scene)); editing sessions are
[§3.17](../03-the-scene/17-editing-sessions.md). Render layers are
[§4.5](../04-drawing/05-render-layers-and-slots.md) and painters [§4.6](../04-drawing/06-painters.md). Path
editing is [§6.8](../06-editing/08-paths.md), text editing
[§6.10](../06-editing/10-text-on-a-canvas.md), and the tool palette is part of the UI kit,
[§11.1](../11-app-chrome/01-the-ui-kit.md).

## Capability tags

A tag is `noun.verb`: what the entry acts on, then what it does to it. The verb is one of `CAPABILITY_VERBS`, a
closed list; the noun is open, and an app writes its own nouns with its namespace (`stoat:link.create`). A noun
holds no `.`, `*`, `/` or whitespace. `CapabilityTag` is `${string}.${CapabilityVerb}`, so a misspelled
verb fails to compile, and `defineTool` throws on a tag that does not parse.

| Verb | Means |
|---|---|
| `create` | Adds nodes. |
| `select` | Changes what is selected. |
| `edit` | Changes a thing's content in place: anchors, text, the scene's structure, the page extents. |
| `transform` | Changes poses. |
| `sample` | Reads a value off the canvas. |
| `apply` | Writes a value onto the selection. |
| `navigate` | Moves the view. Every `navigate` tag is allowed in every mode. |

| Shipped tag | Carried by the kit's tools, or asked for by its actions |
|---|---|
| `view.navigate` | The hand tool, the measure tool. Implicit in every mode. |
| `node.select` | Select, lasso. Actions ask for it too: select all, clear selection, area select, lasso select, and entering a group. |
| `path.create` | Pen, pencil, spiro. |
| `shape.create` | Rect, ellipse, line, polygon, star, image, the stencil tool, knead, warp. |
| `text.create` | Text, sticky. |
| `anchors.edit` | The `anchors` tool, sand, tug. |
| `text.edit` | No tool or action. |
| `page.edit` | No tool or action. Crop mode allows it. |
| `scene.edit` | No tool. Actions ask for it: delete, group and ungroup, reorder, duplicate, clone, and the clipboard's cut and paste. |
| `path.edit` | Slice, shape builder. |
| `stroke.edit` | Girth. |
| `rig.edit` | The rig's bone and weight tools, and their actions. |
| `selection.transform` | No tool. Actions ask for it: move, resize, rotate, align, distribute, nudge, flip, swap, transform again, and two of measure's commands. The selection's resize and rotate handles are chrome whose rule asks for it. |
| `color.sample` | The eyedropper. |
| `fill.apply` | No tool. The paint actions ask for it. |

### Patterns

A mode's `allows` holds **patterns**: a tag, or a tag with `*` for a whole part. A `*` never stands for part of a
noun or verb.

| Pattern | Matches |
|---|---|
| `path.create` | That tag. |
| `path.*` | Every verb on `path`. |
| `*.create` | Every `create` tag, an app's own included. |
| `*.*` | Every tag. |

Patterns go only in a mode's `allows`. A tool, contribution or action names concrete tags, and the `capability:`
selector takes concrete tags too. The registry throws on a mode whose `allows` holds a malformed pattern.

| Name | Signature | Rule |
|---|---|---|
| `CAPABILITY_VERBS` | `readonly CapabilityVerb[]`, frozen | The verbs above, in that order. |
| `SHIPPED_TAGS` | `readonly ShippedTag[]`, frozen | The shipped tags above, in that order. |
| `IMPLICIT_CAPABILITIES` | `readonly CapabilityPattern[]`, frozen | `['*.navigate']`: allowed in every mode and never barred. An entry carrying only `navigate` tags is usable everywhere. |
| `capabilitiesAllowed(allowed, tags)` | `(AllowedCapabilities, readonly CapabilityTag[] \| undefined) => boolean` | True when `tags` is `undefined` or every tag is allowed. One refused tag refuses the entry; an empty list asks for nothing and is allowed. |
| `capabilitiesAllowing(patterns)` | `(readonly CapabilityPattern[]) => AllowedCapabilities` | What a mode allowing only `patterns` permits, `IMPLICIT_CAPABILITIES` included. `capabilitiesAllowing([])` is what every mode allows. |
| `capabilitiesBarring(patterns)` | `(readonly CapabilityPattern[]) => AllowedCapabilities` | Every well-formed tag matching none of `patterns`, and the implicit ones always. |
| `isCapabilityTag(value)`, `isCapabilityPattern(value)` | `(string) => boolean`, narrowing | Whether `value` parses as one. |
| `nounOf(tag)`, `verbOf(tag)` | `(CapabilityTag) => string`, `CapabilityVerb` | The tag's halves: `stoat:link` and `create` for `stoat:link.create`. |
| `checkCapabilities(tags, owner, wild?)` | `(readonly string[], string, boolean?) => void` | Throws on the first that is not a tag (with `wild`, a pattern), naming `owner`. `defineTool`, `createModeRegistry`, `useContributions`, and `useGestureDispatcher` call it, the last two on each contribution's `eligibility.capabilities`. |
| `isShippedTag(value)` | `(string) => value is ShippedTag` | False for an app's own tag, which is still a valid `CapabilityTag`. |

A tool declares tags as `ToolDef.capabilities`; `defineTool` checks them and moves them to
`Tool.eligibility.capabilities`, and the assembled `Tool` has no `capabilities` field of its own. A contribution
declares them as `eligibility.capabilities` ([§5.13](13-contributions.md#eligibility)). Every tool and contribution
gate reads `eligibility.capabilities`. An action asks for a tag through its `eligible` rule's `capability:`
selector (`eligible: { capability: 'selection.transform' }`), which asks the active mode's `AllowedCapabilities`
([§5.13](13-contributions.md#rules-an-actions-eligible)).

### Nouns

The **noun registry** names each noun for chrome that groups tags by noun. Matching never reads it: a tag whose noun
nobody registered still gates. `@weasel-js/modes` registers the nouns of its shipped tags as fallbacks, which an app
may override; an app registers its own.

```ts
registerCapabilityNoun({ name: 'stoat:link', label: 'Links', description: 'Lines joining two ports.' });
```

| Name | Signature | Rule |
|---|---|---|
| `CapabilityNoun` | `{ name, label, description? }` | `name` as tags spell it; `label` for chrome. |
| `registerCapabilityNoun(noun, options?)` | `(CapabilityNoun, { fallback? }?) => () => void` | Registers or overrides a noun; returns a disposer, which uncovers what it displaced. |
| `capabilityNounRegistry` | `Reflection<CapabilityNoun>` | Every registered noun, keyed by name, named `'capability nouns'`. |
| `capabilityNounOf(tag)` | `(CapabilityTag) => CapabilityNoun \| undefined` | The registered noun `tag` names. |

## A mode: `ModeDefinition`

| Field | Shape | Default | Meaning |
|---|---|---|---|
| `id` | `string` | required | Unique within a registry. The machine treats `'normal'` as the resting mode. |
| `label` | `string` | `id` | The name chrome shows. Read it through `modeLabel(mode)`. |
| `description` | `string` | none | One sentence, for a tooltip or a hint line. |
| `kind` | `'soft' | 'strict'` | required | The lifecycle; see [The mode machine](#the-mode-machine). |
| `allows` | `CapabilityPattern[] \| { except: CapabilityPattern[] }` | required | What the mode allows beyond `IMPLICIT_CAPABILITIES`, as [patterns](#patterns): a list, which refuses every tag it matches none of, or `{ except }`, which allows every tag but those it matches, an app's own included. An implicit tag is never barred. |
| `scoping` | `boolean` | required | When true, nodes outside the mode's target dim and stop taking pointer hits ([Scoping](#scoping)). |
| `workspace` | `WorkspaceVisual` | none | The tint of the workspace around the page: `{ tint?, gradient?: 'top-down' | 'bottom-up', intensity? }`. |
| `entry` | `ModeEntry` | none | `{ shortcut?, trigger?: 'double-click-target', targets?: readonly string[] }`, where `targets` needs `trigger`. |
| `exit` | `{ shortcut? }` | none | Leaves a soft mode, keeping its edits. |
| `discard` | `{ shortcut? }` | none | Leaves a soft mode, taking its edits back. |
| `commit` | `{ shortcut? }` | none | Ends a strict mode, keeping its edits. |
| `cancel` | `{ shortcut? }` | none | Ends a strict mode, taking its edits back. |
| `defaultTool` | `string` | none | The tool the mode starts on. Entering activates it, leaving restores the tool active at entry (or, if that is gone, the one the default tool replaced), and the mode's exit or cancel key pressed with another tool on returns to it instead. Ignored where the canvas mounts no tool by that id. |

A **`ModeShortcut`** is a key chord (`'Escape'`, `'Mod+Alt+T'`) or `{ apple?, other? }`, one chord for macOS and
iOS and one for everything else. A platform left out has no key there. `shortcutOn(shortcut, apple)` returns the
chord for one side, or `undefined`.

`entry.targets` lists routing kinds, the `Hit.kind` vocabulary a binding's `kind:<k>` target reads (`'path'`, or
an app's `'group'`). A `'double-click-target'` trigger with no targets binds nothing: the mode is entered by
something else.

| Helper | Signature | Returns |
|---|---|---|
| `modeLabel(mode)` | `(ModeDefinition) => string` | `label`, else `id`. |
| `defaultToolOf(mode, has)` | `(ModeDefinition, (toolId) => boolean) => string | null` | `defaultTool` when `has` says the canvas mounts it, else `null`. |
| `eligibleForMode(mode, toolTags)` | `(ModeDefinition, readonly CapabilityTag[]) => boolean` | `capabilitiesAllowed` over what the mode's `allows` matches, plus `IMPLICIT_CAPABILITIES`. |
| `shortcutOn(shortcut, apple)` | `(ModeShortcut | undefined, boolean) => string | undefined` | See above. |

## Shipped modes

Each is a frozen `ModeDefinition`. `DEFAULT_MODES` lists them in this order, ready for `createModeRegistry`.
`defaultModeById(id)` returns one and throws on an unknown id; for an app's own set, use the registry's `byId`.

| Constant | `id` | `kind` | `allows` | `scoping` | Tint | Keys and trigger | `defaultTool` |
|---|---|---|---|---|---|---|---|
| `NORMAL` | `'normal'` | soft | `{ except: ['anchors.edit', 'text.edit'] }` | no | none | none | none |
| `PATH_EDIT` | `'path-edit'` | soft | `anchors.edit` | yes | `#3b82f6` | Enter, or a double-click on a `path`; exit Escape; discard Cmd+Escape on Apple | `'anchors'` |
| `FREE_TRANSFORM` | `'free-transform'` | strict | `selection.transform` | no | `#f59e0b` | `Mod+Alt+T`; commit Enter; cancel Escape | none |
| `TEXT_EDIT` | `'text-edit'` | soft | `text.edit` | no | `#10b981` | `'double-click-target'` with no targets; exit Escape; discard Cmd+Escape on Apple | none |
| `CROP` | `'crop'` | strict | `page.edit`, `path.edit` | no | `#ef4444` | `C`; commit Enter; cancel Escape | none |

Every tint is `bottom-up` at intensity `0.12`. Discard is `{ apple: 'Meta+Escape' }` and has no key off Apple,
where Ctrl+Escape opens the Windows Start menu. Free transform avoids Cmd+T and Mod+Shift+T, which a browser keeps
for tabs. `TEXT_EDIT` names no targets because the text-edit opening enters it.

In this tree only path edit has a host that enters and leaves it ([Path edit as a mode](#path-edit-as-a-mode));
no package under `packages/` refers to the other three by id (read by searching for their ids).

## The registry and eligibility

```ts
function createModeRegistry(opts: { modes: readonly ModeDefinition[]; initial: string }): ModeRegistry
```

Throws when two modes share an id, a mode's `allows` holds a malformed pattern, or `initial` names none of them. Each definition is deep-frozen in place as it
is registered: to change what a mode allows, register a changed copy.

| `ModeRegistry` member | Behavior |
|---|---|
| `current()` | The active `ModeDefinition`. |
| `list()` | Every mode, in registration order. |
| `setMode(id)` | On a registry you made, not on a machine's. Makes `id` active and bumps the version; the same mode again does nothing. Throws on an unknown id. |
| `byId(id)` | The mode; throws on an unknown id. |
| `getVersion()` | A monotonic counter, for render-cache invalidation. |
| `subscribe(listener)` | Notified on each change; returns the unsubscribe. |
| `reflection` | A `Reflection<ModeDefinition>` named `'modes'`, keyed by id, sharing the registry's version. |

Everything that only reads which mode is active takes a **`ReadonlyModeRegistry`**, a `ModeRegistry` without
`setMode`, so a registry of your own and a machine's both fit.

| Function | Signature | Returns |
|---|---|---|
| `isToolEligible(reg, tool)` | `(ReadonlyModeRegistry, ToolLike) => boolean` | `eligibleForMode` of the active mode and every tag `tool` claims, in `capabilities` or `eligibility.capabilities`. `ToolLike` is `{ id, capabilities?, eligibility?: { capabilities? } }`: a `ToolDef`, an assembled `Tool`, and a contribution all satisfy it. |
| `isContributionEligible(reg, entry)` | `(ReadonlyModeRegistry, ContributionLike) => boolean` | The same answer. `ContributionLike` is `ToolLike`. |
| `activeModeOf(mode)` | `(ModeDefinition) => ActiveMode` | `{ id, allowedCapabilities }`: the shape a canvas gates on. `allowedCapabilities` is an `AllowedCapabilities`, `{ has(tag) }`, compiled once from the mode's patterns, with no list to give. |
| `createActiveModeReader(registry)` | `(ReadonlyModeRegistry) => () => ActiveMode` | A reader returning the same object until the registry's version changes. `<SceneCanvas modes>` builds one. |

**No registry is not the same answer everywhere.** A contribution or tool gate with no registry allows every
entry. A rule (an action's `eligible`, or a chrome rule) with no registry sees mode `'normal'` and
`DEFAULT_ALLOWED_CAPABILITIES`, which is what `NORMAL` allows, so `capability: 'anchors.edit'` is
false on a canvas with no modes.

## The mode machine

`createModeMachine(opts: CreateModeMachineOptions): ModeMachine`.

| `CreateModeMachineOptions` field | Default | Meaning |
|---|---|---|
| `modes` | required | The definitions. One must have id `'normal'`: the machine's registry starts there and throws without it. |
| `history` | required | The `History` edits are recorded on. |
| `initial` | `'normal'` | The mode to open in, entered as `enterMode` enters it. |
| `initialTargetId` | `null` | The target `initial` is entered on. |
| `journalSoftModes` | `() => true` | Whether a soft mode keeps its edits in a journal of its own. Read on each entry. |
| `detached` | `false` | Open without recording: modes are entered and left, but nothing is recorded until `attach`. Making a detached machine touches no history, so a render may make one. |

How a mode records its edits:

| Mode | Recording | While open | Closed keeping edits | Closed taking them back |
|---|---|---|---|---|
| Strict | A journal, `history.beginJournal({ targetId, label: id })` | Undo steps inside the journal. | `commitMode`: the journal commits as one entry labeled `modeLabel(mode)`. | `cancelMode`: the journal is canceled. |
| Soft, `journalSoftModes()` true | A journal, as above | Undo steps inside the journal. | `exitMode`: one entry labeled `modeLabel(mode)`. | `discardMode`: the journal is canceled. |
| Soft, `journalSoftModes()` false | No journal: each edit is its own entry on `history` | Undo steps through `history` itself. | `exitMode`: the entries stay. | `discardMode`: `history` is put back where it stood at entry ([Discarding without a journal](#discarding-without-a-journal)). |

| `ModeMachine` member | Behavior |
|---|---|
| `registry` | The machine's modes as a `ReadonlyModeRegistry`: only entering and leaving a mode changes which is active. |
| `getActiveJournal()` | The open mode's journal, or `null`, which it also is in a soft mode recording straight to `history`. |
| `getActiveTargetId()` | The open mode's target, or `null`. |
| `enterMode(id, { targetId? })` | Enters `id` on `targetId` (default `null`). `'normal'` does nothing. **Throws while any mode other than normal is open**, and on an unknown id. |
| `exitMode()` | Closes an open soft mode, keeping its edits. Does nothing otherwise. |
| `discardMode()` | Closes an open soft mode, taking its edits back. Does nothing otherwise. |
| `commitMode()` | Closes an open strict mode, keeping its edits. Does nothing otherwise. |
| `cancelMode()` | Closes an open strict mode, taking its edits back. Does nothing otherwise. |
| `leaveMode()` | Closes whatever is open, keeping its edits: a soft mode exits, a strict one commits. |
| `attach()` | Starts recording, the open mode's edits from now as entering would. Does nothing when attached. |
| `detach()` | Stops recording and keeps the mode and its target: the open journal lands on `history` as one entry, and edits go straight to `history` until `attach`. |

Closing returns the registry to `'normal'` and clears the target. A mode is one at a time: to move from one soft
mode to another, close the first. A detached machine records nothing, so `cancelMode` and `discardMode` take back
no edit made before `attach`. While a journal commits or cancels, the history's listeners find `getActiveJournal()`
null, so an edit one of them makes goes to `history`. When a journal cannot close (one opened inside it is still
open), the call throws and leaves the mode, its journal, and the attachment as they were, to try again.

`EnterModeArgs.targetId` is documented as required for a scoping mode, but the machine does not check it.

`enterModeOn(machine, modeId, targetId)` puts the machine in `modeId` on `targetId` from wherever it is: already there on that target does
nothing; any other soft mode, on this target or another, is exited first; an open strict mode keeps its
transaction and nothing happens. `canEnterModeOn(machine, modeId, targetId)` says whether it would change anything.
Both throw on an unknown `modeId`, leaving the open mode as it was.

### Discarding without a journal

A soft mode recording straight to `history` logs every step that changes the document from entry on: pushes,
coalesced edits, undos, redos, and `goto`s, of entries from before the mode as well as its own. `discardMode` takes
them back, newest first:

- By undo and redo, as far as those reach. In a branching history that includes a branch an entry was kept on.
- An entry from before the mode that it undid and no redo reaches is applied again under its own label.
- An edit that coalesced into the entry on top at entry (a text edit joining its insert) comes out of it: that entry
  is replaced by one whose undo returns where the original's did.
- Edits no undo reaches, because a capped history evicted them or `clear()` dropped them, are taken back by one entry
  labeled `'Discard'`.

The document always ends as it stood at entry. The redo stack does too, entries a push evicted being applied again
and undone, unless a `'Discard'` entry was needed or the host called `dropRedo` itself. None of the mode's edits are left to
redo or on a branch.

## React { .react }

From `@weasel-js/modes/react`.

```ts
function useModeMachine(host: ModeMachineHost, opts: UseModeMachineOptions): ModeMachine
function useModeId(machine: ModeMachine): string
```

`ModeMachineHost` is `{ history, setActiveJournalAccessor(fn | null) }`, which a scene is.
`UseModeMachineOptions` is `CreateModeMachineOptions` without `history` and `detached`: the hook attaches the
machine while it is mounted.

`useModeMachine` makes the machine detached, so a render may make it twice, and attaches it in an effect, where
it also hands `host` an accessor so the scene's edits go to the open mode's journal. Unmounting detaches it,
landing an open journal on the history as one entry, and clears the accessor. The machine is remade when `host`'s
history or `opts.modes` changes, compared by identity: pass a stable array. `initial` and `initialTargetId` are
read from the render that makes a machine, and changing them alone makes no new one; `journalSoftModes` is read as of the last render.

`useModeId(machine)` returns the active mode's id and re-renders when it changes.

## Decorations and scoping

### Decorations

`createModeDecorations({ registry })` holds painters keyed by mode id, and `paint()` runs the newest one
registered for the active mode. The full table is [§5.15](15-affordances-and-chrome.md#mode-decorations). Core's
`createModeDecorationLayer(decorations, { id?, label? })` is the world-space render layer that draws them (id
`'mode-decorations'`, label `'Mode decorations'`), repainting on the decorations' notifications.

### The workspace tint

```ts
function createWorkspaceTintLayer(opts: WorkspaceTintLayerOptions): RenderLayer<unknown>
```

A screen-space layer, from core, painting the active mode's `workspace`. Put it in the canvas's layers yourself:
`<SceneCanvas modes>` does not add it.

| `WorkspaceTintLayerOptions` field | Default | Meaning |
|---|---|---|
| `registry` | required | The registry to follow. |
| `page` | none | `() => Rect | null`, the page in world coordinates. Given, the tint covers four strips around the page, each fading toward the page edge when the visual names a gradient. Absent, or with the page off screen, the tint covers the whole canvas. |
| `intensity` | each visual's `intensity`, else `0.12` | One opacity for every mode. |
| `fallback` | none | `{ visual, subscribe }`: the visual for a mode with no tint of its own, and what announces a change to it. |
| `id`, `label` | `'mode-tint'`, `'Mode tint'` | The layer's. |

A `tint` of `'transparent'` counts as none. Over the whole canvas, `'top-down'` fades from the top and anything
else from the bottom.

### Scoping

```ts
function createScopingDim(opts: CreateScopingDimOptions): ScopingDim
```

A `NodeScope` says how a canvas treats each node: lit or dimmed, hit or not. A `ScopingDim` is one built over a
registry; it computes no targets itself.

| `CreateScopingDimOptions` field | Default | Meaning |
|---|---|---|
| `registry` | required | The registry whose active mode's `scoping` decides. |
| `getTargetIds` | required | `() => ReadonlySet<string>`: the ids in scope, which the app computes. |
| `dimAlpha` | `OUT_OF_SCOPE_ALPHA` (`0.3`) | The alpha of a node out of scope, clamped to [0, 1]; `NaN` gives the default. |

| `ScopingDim` member | Behavior |
|---|---|
| `alphaFor(id)` | `1` in a mode without `scoping` or for an id in scope, else the dim alpha. |
| `isPointerInteractive(id)` | `true` in a mode without `scoping`, else whether the id is in scope. |
| `getVersion()` | The registry's version plus the calls to `invalidate`. |
| `subscribe(listener)` | Notified on a mode change and on `invalidate`. |
| `invalidate()` | Says the target set changed without a mode switch. |

Wire it to `<SceneCanvas alphaFor>`, `isPointerInteractive`, and `redrawOn`. It is safe to consult in every mode.

## On a canvas { .react }

### `<SceneCanvas modes>`

`modes?: ReadonlyModeRegistry`. Given one, the canvas:

- gates every tool and contribution on the active mode's tags, for routing and for drawing overlays: an entry the
  mode bars has no live bindings and draws nothing;
- gates tool activation keys (`tool.activate`) on the same rule;
- activates a mode's `defaultTool` on entry and restores the prior tool on leaving, and sources the
  `modeDefaultTool` dep;
- fills the rule context's `mode` and `allowedCapabilities` from a `createActiveModeReader`, so an action's
  `eligible` and the chrome rules see the mode;
- repaints when the mode changes;
- hands every registered mode to the dev-time route-conflict check, which otherwise checks against
  `DEFAULT_MODES`;
- revokes anchor editing in a mode that does not allow `anchors.edit`.

Omitted, the canvas behaves as the kit's normal mode, every tag passes the tool gates, and nothing revokes anchor
editing. The canvas does not enter or leave modes: install the shortcut and trigger contributions below with
`<SceneCanvas ambient>` and pass the same registry to `modes`, or call the machine.

### Mode shortcuts

```ts
function createModeShortcutsContribution(registry: ReadonlyModeRegistry, handlers: ModeShortcutHandlers): Contribution<never>
function createModeMachineShortcuts(machine: ModeMachine, opts?: { target?: (id) => string | null | undefined }): Contribution<never>
function modeShortcutSpec(shortcut: string): KeySpec
```

`createModeShortcutsContribution` returns an always-on contribution, id `'modes.shortcuts'`, with one action per
shortcut this platform has a chord for and whose handler is given. A role with no handler binds nothing, and its
key falls through. Give the canvas the same registry:

```tsx
<SceneCanvas modes={registry} ambient={[createModeShortcutsContribution(registry, handlers)]} />
```

| `ModeShortcutHandlers` field | Bound to | Live while |
|---|---|---|
| `enter(id)` | Each mode's `entry.shortcut` | Another soft mode is active (normal included) and `canEnter(id)` says yes. No entry key is live inside a strict mode. |
| `canEnter(id)` | | Default yes. A mode that needs a target it lacks answers no. |
| `exit()` | `exit.shortcut` | That non-resting mode is active. |
| `discard()` | `discard.shortcut` | That non-resting mode is active. |
| `commit()` | `commit.shortcut` | That non-resting mode is active. |
| `cancel()` | `cancel.shortcut` | That non-resting mode is active. |

Each action is `mode.<mode id>.<role>` (role `entry`, `exit`, `discard`, `commit`, or `cancel`), labeled with a
verb and `modeLabel` ("Exit Path Edit"), bound to its chord between gestures with binding id
`mode.<mode id>.<role>.key`, and requires the `activeTool` and `modeDefaultTool` deps. Its `eligible` is
`{ mode: <id> }` for a leaving key and `{ mode: { in: <the other soft modes> } }` for an entry key, and its
`enabled` checks the same for dispatchers without a rule context.

- The bindings ride the ambient tier: the active tool's own binding on the key comes first (Enter finishing a
  slice), and the mode key fires once it declines. Gated on their modes, they outrank an ungated ambient binding
  such as Escape clearing the selection.
- Leaving keys run between gestures, so Escape mid-drag cancels the drag first. An entry key yields
  only when `canEnter` is given; without it, an entry key that shares a chord with a soft mode's leaving key is
  reported as a route conflict. Entry keys take priority over leaving keys on the same chord.
- `exit` and `cancel`, pressed while a tool other than the mode's `defaultTool` is active, return to that tool
  instead (`returnToModeDefault`), so the next press leaves.
- Keys typed into an editable element never reach them.

`createModeMachineShortcuts(machine, { target })` wires the handlers to a machine: `exit`, `discard`, `commit`,
and `cancel` to its methods, and, given `target`, each entry key to `enterMode(id, { targetId })`. `target(id)`
returns a node id, `null` for no target, or `undefined` when the mode cannot be entered now. Entry keys work from
normal only, since the machine holds one mode at a time.

`modeShortcutSpec(chord)` turns a chord into a key spec; modifier names are case-insensitive and the last segment
is the key.

### Double-click triggers

```ts
function createModeTriggersContribution(registry: ReadonlyModeRegistry, handlers: ModeTriggerHandlers): Contribution<never>
```

An always-on contribution, id `'modes.triggers'`. For each mode whose `entry.trigger` is
`'double-click-target'` with at least one target, it adds an action `mode.<id>.trigger`, labeled "Enter
<label>", bound to a double-click on `kind:<k>` for each target kind (binding id
`mode.<id>.trigger.doubleClick.<k>`), requiring the `hitAt` dep.

| `ModeTriggerHandlers` field | Default | Meaning |
|---|---|---|
| `enter(id, targetId)` | none | Enters mode `id` on the node. Without it nothing is bound. |
| `canEnter(id, targetId)` | yes | Where it says no, the double-click falls through to the next binding on it. |

The target is the node `hitAt` classified the double-click on, its `doubleClick` hit else its hit, so a
double-click on a grouped member names its outermost group inside the entered group. The action is live in every
mode, its own included, so a double-click on another node moves the mode onto it. The bindings ride the ambient
tier: a tool that claims the double-click keeps it.

### The tool palette

`@weasel-js/ui`'s `ToolPalette` takes `modeRegistry` and `ineligible`. Given a registry, it asks
`isContributionEligible` of each tool and re-renders on a mode change.

| Prop | Default | Meaning |
|---|---|---|
| `modeRegistry` | none | Without it every tool is eligible. |
| `ineligible` | `'dim'` | `'dim'` greys a barred tool out, aria-disabled and inert, with the reason "disabled in <mode id> mode"; `'hide'` leaves it out. |

## Path edit as a mode { .react }

Path editing works with or without modes. With a machine, the open path is the path-edit mode's target, so
opening a path enters the mode and closing it leaves.

```ts
function usePathEditMode(scene: ModeMachineHost, opts?: UsePathEditModeOptions): PathEditMode
```

It makes a mode machine on the scene's history (`useModeMachine`) and a path-edit host driving its path-edit
mode, and returns `{ machine, modes, pathEdit }`: pass `modes` and `pathEdit` to `<SceneCanvas>`.

| `UsePathEditModeOptions` field | Default | Read | Meaning |
|---|---|---|---|
| `id` | none, in normal | on mount | The path open at the start, in the path-edit mode. |
| `definitions` | `DEFAULT_MODES` | on mount | The machine's modes. |
| `journalSoftModes` | `() => true` | each render | As `createModeMachine`'s. |
| `mode` | `'path-edit'` | on mount | The path-edit mode's id. |
| `anchors` | none | on mount | Flat indices of the anchors selected at the start. |
| `editable` | every id | each render | `(id) => boolean`: whether a node has anchors to edit. The mode can sit on one that has none, and then no path is open. |

`createMachinePathEditHost(machine, { mode?, anchors?, editable? })` is the host alone: its target reads
`getActiveTargetId()`, opens with `enterModeOn(machine, mode, id)`, and closes with `exitMode()`.

`createPathEditHost(opts)` holds the state itself. Given `modes` (any `{ current, setMode, subscribe }`), a path
counts as open only while the registry is in `mode`; opening one calls `setMode(mode)`, and closing the open one
sets `exitMode` (default `'normal'`). A mode left some other way keeps its target, so returning to it reopens the
same path. Given `target`, it reads and moves the open path through it instead and ignores `id`.

On the canvas side, path-tools' `enterPathEdit` action (a double-click on a path body, `eligible: { mode: 'normal' }`)
and `leavePathEdit` (Escape, `eligible: { mode: 'path-edit' }`) call the host's `setEditingId`. `leavePathEdit`
first returns to the mode's default tool when another is on. With `modes`, the open path is masked, not cleared,
while the active mode does not allow `anchors.edit`: a machine can leave the mode without running
`leavePathEdit`.

## Read from

`packages/modes/package.json`; `packages/modes/src/`: `index.ts`, `react.ts`, `capabilities.ts`,
`modeDefinition.ts`, `presets/default.ts`, `registry.ts`, `eligibility.ts`, `frozen.ts`, `machine.ts`,
`historySession.ts`, `sessionLog.ts`, `redoAtEntry.ts`, `enterModeOn.ts`, `decorations.ts`, `scopingLayer.ts`, `useModeId.ts`,
and `useModeMachine.ts`; `packages/core/src/domains/modes/modeLayers.ts` and `modeTriggers.ts`;
`packages/core/src/canvas/SceneCanvas/props.ts`, `useCanvasTools.ts`, `useToolKeybindings.ts`,
`useSceneRedrawSources.ts`, `useSceneCanvasPathEdit.ts`, and `pathEditHost.ts`;
`packages/core/src/canvas/SceneCanvas/SceneCanvas.tsx`; `packages/core/src/canvas/deps/modeDefaultTool.ts`;
`packages/core/src/tools/useKeybindings.ts`; `packages/core/src/domains/chrome-caps/useChromeCaps.ts`;
`packages/core/src/domains/paths/pathEditState.ts`; `packages/core/src/barrel/canvas.ts` and `renderer.ts`;
`packages/routing/src/contributions/modeShortcuts.ts`, `eligibility.ts`, `types.ts`, `assemble.ts`, and
`useContributions.ts`; `packages/routing/src/eligibility/rule.ts` and `ruleCtx.ts`;
`packages/routing/src/tools/routeTypes.ts`, `defineTool.ts`, `useTools.ts`, `useModeDefaultTool.ts`, and
`returnToModeDefault.ts`; `packages/path-tools/src/host/usePathEditMode.ts`, `createMachinePathEditHost.ts`, and
`createPathEditHost.ts`; `packages/path-tools/src/pathEdit/enterPathEdit.ts`, `leavePathEdit.ts`, and
`anchorsTool.ts`; `packages/ui/src/components/ToolPalette/ToolPalette.tsx` (2026-12-12).

Not yet covered here, and still to be read from the source: how the dev-time route-conflict check uses the
registered modes to decide whether two gated actions can compete (`useRouteConflictReport` and
`tools/routing/reflection/`), and `ToolRail`'s handling of disabled tools.
