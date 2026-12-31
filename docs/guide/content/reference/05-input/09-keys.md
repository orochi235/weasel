---
packages: [routing, gestures, core, editor, ui]
---

# 5.9 Keys

A key is a gesture like a drag: an action answers it through a binding with a `key` or `keyHeld` spec, and the
dispatcher that hears it runs the action. There is no separate shortcut system. Tools are switched by keys
through two actions with an entry per tool, `tool.activate` for a key pressed and `tool.offhand` for a key held.
Which dispatcher hears a key is settled per page: the canvas last pressed or scrolled in holds the keys.

The specs come from `@weasel-js/gestures`; the actions, tools, key routing, and the shortcut readers from
`@weasel-js/routing`, whose dispatcher is React (`useGestureDispatcher`). `@weasel-js/core` re-exports what a
canvas needs and adds `useKeybindings`; `@weasel-js/editor` adds `useEditorKeys` for keys with no canvas; and
`@weasel-js/ui` has the shortcut sheet.

How a binding is declared and overridden is [§5.5](05-bindings.md); the dispatcher that matches it,
[§5.6](06-the-dispatcher.md); scopes, [§5.10](10-input-scopes.md); multi-key
keymaps and leader keys, [§5.11](11-keymaps.md); tools,
[§5.12](12-tools.md). The guide teaches keys in
[Chapter 15](../../15-keys-scopes-and-keymaps.md).

## Keys are bindings

```ts
interface KeySpec {     kind: 'key';     key: string | string[]; code?: string | string[]; mods?: ModSpec; phase?: PhaseSpec }
interface KeyHeldSpec { kind: 'keyHeld'; key: string | string[]; code?: string | string[]; mods?: ModSpec; phase?: PhaseSpec }
```

A `key` spec fires on keydown; a `keyHeld` spec holds while the key is down and releases on keyup, for "hold
Space for the hand tool" interactions. Either goes in an action's `defaultBinding`, or in a tool's `bindings`.

| Field | Rule |
|---|---|
| `key` | One key or several, matched case-insensitively against `KeyboardEvent.key`. Shift is matched like any modifier, so a character typed with it needs it: `?` on a US keyboard is `{ key: '?', mods: { shift: true } }`. |
| `code` | The physical key, as `KeyboardEvent.code` (`'BracketRight'`), or several. Tried before `key`, and either matching is enough, so that key matches whatever character a layout or a held modifier makes it type. `mods` must still allow each modifier held, as `{ shift: 'optional' }` does. `key` is still what a route names the binding by. |
| `mods` | A spec with no `mods` matches only an unmodified key; a modifier not named must not be held. `'optional'` allows either. |
| `phase` | When in a gesture the key is live; tool keys use `BETWEEN_GESTURES`. |

`heldKeySpec(key)` is the one place a hold-a-key spec is built. A modifier key gets every modifier optional,
since its own keydown reports its flag set; any other key engages with Shift or Alt already down and not with
Cmd or Ctrl, so a letter trigger leaves its browser chord alone. A list mixing modifier and other keys throws.

Two `BindingOptions` apply only to keys:

| Option | Default | Effect |
|---|---|---|
| `over` | `false` | Live while the pointer is over the surface, whichever canvas holds the keys, and only then: a key that means "here", such as a magnifier's peek, on a page with several surfaces. A held key follows the pointer: one already down when the pointer arrives presses the binding, and leaving releases it. |
| `inFields` | `false` | Live also while focus is in a text field. Only a chord with Ctrl or Cmd, or a function key (F1 to F24), reaches one there (`fieldChord`); any other key is typing. For a key a field has no use for, such as Mod+S. |

## Tool keys

| Action | Id constant | Binding per tool | Does |
|---|---|---|---|
| `tool.activate` | `TOOL_ACTIVATE_ID` | A `key` spec with `params: { toolId }`, id `tool.activate.<toolId>` | Makes the tool active. Imperatively: `registry.trigger('tool.activate', { toolId })`. |
| `tool.offhand` | `TOOL_OFFHAND_ID` | A `keyHeld` spec with `params: { toolId }`, overridable as `tool.offhand.<toolId>` | Pushes the tool onto the hotkey stack while the key is held, and pops it on release. |

Each is one parametric action with an entry per tool, so a binding override or a shortcut sheet treats each
tool's key separately. A tool declares its keys and the host does no wiring:

| Tool field | Shape | Becomes |
|---|---|---|
| `keybinding` | `ToolKeybinding`: `key` (one or several), `mod` (Cmd on Mac, Ctrl elsewhere; default `false`), `alt` (default `false`), `shift` (`false` or absent forbids Shift, `true` requires it, `'optional'` allows either) | A `tool.activate` binding (`buildToolActivateBindings`). Every built-in tool declares one, `R` for the rectangle. |
| `hotkey` | `HotkeyTrigger`: a modifier, `'space'`, or any other key | `Tool.eligibility.offhand`, from which assembly registers the `tool.offhand` binding (`buildToolOffhandBindings`, `offhandKeyFor`). Never while typing in a text field. |

- An offhand tool engages only between gestures. Swapping it in mid-drag would cancel the drag, and the key is
  left to the gesture's own tool: Space repositions a shape being drawn.
- `useKeybindings` (core) wires both, plus Escape returning to the default tool (`defaultTool`; the tool active
  when the hook was first enabled for the `ToolsApi` it holds, or `null` for no Escape). Activation is gated on the active mode: a key is refused for
  a tool whose `eligibility.capabilities` the mode does not allow, the same test that greys it out in
  `ToolPalette`. `<SceneCanvas>` passes its `modes` prop.
- `createToolOffhandAction(bindings)` (routing) builds the offhand action for a host assembling its own registry;
  the activate action's builder is internal to core.

## Who gets a key

Every dispatcher listens for keys on `window`. For each keydown:

1. A key is left alone when focus is inside an open ARIA menu, on a control that owns the key
   (`focusedControlOwnsKey`: a select's or spin button's arrows, a radio's), in a text field (unless the
   binding is `inFields` and the key is a field chord), or inside a modal dialog the canvas sits behind.
   A modal dialog is a `role="dialog"` or `alertdialog` with `aria-modal="true"`, a native `<dialog>` opened
   with `showModal()`, or an ARIA dialog that has made the page around it `inert` or `aria-hidden`, as React
   Aria's modals do. A canvas inside the dialog keeps its keys.
2. A key a focused widget already handled (`defaultPrevented`) is its own.
3. The dispatcher holding the keys acts on it. So does the one under the pointer, for its `over` bindings alone.

A key a binding handles has its browser default prevented, and so does the autorepeat of a key held by a
gesture in flight; an unhandled key keeps it.

**The keys go to the canvas last pressed or scrolled in**, across every React root on the page, and to none
before the first. The holders are kept oldest first; one leaves the list when it unmounts, so the keys fall back
to the canvas used before it rather than to nothing. A canvas in a side panel therefore does not take Space from
the page until someone presses in it. An actions registry answers whether it holds them with `holdsKeys()`.

`claimKeys` (on `useGestureDispatcher` and `<SceneCanvas>`, default `false`) takes the keys on mount, as a
press would: for an app whose canvas is the page, so its shortcuts work before the first click and after a
selection made in its own UI. The keys come back to it when a canvas pressed after it unmounts.

## Command keys with no canvas

`useEditorKeys()` (`@weasel-js/editor`) mounts a dispatcher on the actions registry in scope with no element,
which runs the keys bound there when no canvas holds them. It listens first, so a canvas in a scope below does
not also run the same binding; while a canvas on this same registry holds the keys, it hears nothing, and that
canvas runs them with its own views and deps. The editor frame is [§13.1](../13-app-frames/01-the-editor-frame.md).

## Showing shortcuts

Shortcuts are read from the bindings, never written down twice. The display form is `ActionShortcut`
(`ShortcutInput` from gestures): the chip a menu row draws.

| Function | Answers |
|---|---|
| `keySpecShortcut(spec)` | The chip for one spec, or `undefined`. A `key` listing spellings of one keycap (`['[', '{']`) is named by the first. An `'optional'` modifier is not part of the chip. A required `ctrl` or `meta` has no chip form: the display shape carries only `mod`. Pointer specs have none. |
| `keySpecShortcuts(spec)` | One chip per keycap: `['Delete', 'Backspace']` is two. A lone non-ASCII character after the first key is that key's Option or AltGr spelling. |
| `actionShortcuts(action, params, kind)` | Every chip an action answers to, in declaration order, duplicates once. With `params`, only bindings that pass those values (each variant of `flip` gets its own key); with `kind`, only `'key'` or `'keyHeld'` bindings. |
| `bindingShortcuts(action, bindings, params, kind)` | The same, from bindings given, such as those a tool declares for the action. |
| `actionItemShortcuts(item)` | What a menu entry shows: its own `shortcut` text when declared, else its bindings' chips. |
| `toolShortcutsOf(actions, toolIds, extra)` | Each tool's activation keys (`ToolShortcuts`, by tool id), under the overrides and tunings in force. |
| `declaredToolShortcuts(tools)` | The keys tools declare in `keybinding`, before any override. |
| `ToolsApi.shortcuts` | `toolShortcutsOf` kept current as bindings change, stable while they read the same (routing's internal `useToolShortcuts`). |
| `describeShortcuts(actions, { tools, toolSets, overrides })` | A whole sheet: `tools` grouped by tool set (then `other`), `commands` grouped by `Action.group`, and `held` (tools on their hold key and `keyHeld` actions). A key with a required Ctrl or Meta is left out. |
| `heldToolBindings(offhand, extra)` | The bindings that hold each tool on a key, by the tool id their params name: the `tool.offhand` action's own, then `extra`, such as those tools declare for it. |

`<ShortcutSheet>` (`@weasel-js/ui`) draws a `describeShortcuts` result. `useShortcutSheetCommand(open, options)`
registers `shortcuts.show` (`SHORTCUT_SHEET_ID`), bound by default to `SHORTCUT_SHEET_KEY`: Shift+/ with `code`
`'Slash'`, so it is the key US layouts put / on whatever another layout types there. `keys: null` binds none.
Keymaps answer the same question for their own sequences (`keymapShortcuts`, [§5.11](11-keymaps.md)).

## Read from

`packages/gestures/src/ui/spec.ts`, `fieldChord.ts`, and `keyOwner.ts`;
`packages/routing/src/interactions/actions/bindingOpts.ts`, `toolOffhand.ts`, `actionShortcuts.ts`,
`keyOrder.ts`, and `inputScope.tsx`; `packages/routing/src/interactions/dispatcher/channels/keyboard.ts` and
`modal.ts`, and `gestureDispatcherOptions.ts`; `packages/routing/src/tools/types.ts`, `routeTypes.ts`,
`toolShortcuts.ts`, `useToolShortcuts.ts`, and `describeShortcuts.ts`; `packages/routing/src/index.ts`;
`packages/core/src/interactions/actions/defaults/toolActivate.ts`, `packages/core/src/tools/useKeybindings.ts`, and
`packages/core/src/canvas/SceneCanvas/SceneCanvas/props.ts`; `packages/editor/src/editorCommands.ts`; and
`packages/ui/src/components/ShortcutSheet/` (2026-12-12). Read at the level of exported signatures and doc
comments, with the keyboard channel's keydown handler read in full.

Not yet covered here, and still to be read from the source: key repeat, and how a held key is released when
the window loses focus (`keysDown` in the keyboard channel).
