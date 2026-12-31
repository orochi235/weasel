# 28. Menus and commands

Every edit in Stoat runs through a registered action, reached since Chapter 9 by a row of the menu bar, a glyph on
the toolbar, a key, or a gesture that names it. This chapter adds the other surfaces that list actions: a context
menu under the pointer, a command palette that searches every action, and a sheet of every key. It also gives the
menu bar a Help title and rows that hold values. **A menu holds no code**: it is a schema whose rows name registered
actions, and the kit draws one schema as a context menu, a menu bar, or a submenu. So this step writes no handler
for any of them. It declares the menus, mounts the components that draw them, and registers the palette as an action
so that a row can name it.

```weasel-embed
chapter: 28
width: 832
height: 656
```

Right-click Start: it is selected, and a menu offers Paint, the clipboard rows, Duplicate, Delete, and an Arrange
submenu. Paste is disabled until something is copied. Copy Start, right-click an empty part of the page, and
choose Paste: the copy's corner lands under the pointer. Open View in the bar and choose Show rulers, which is the
preference the Preferences dialog holds. Press Cmd+K on a Mac, or Ctrl+K elsewhere, and type "align". Press
Shift+/ for the sheet of keys. The palette and the sheet are under Help too.

## A menu is data

A menu is a prefs schema: Chapter 20's `pref.group`, holding the two leaves Chapter 9's menu bar was written in,
`pref.action(id)` and `pref.actions(group)`. Stoat's menus share a few runs of rows:

```ts
--8<-- "stoat/src/steps/28-menus/menus.ts:shared-runs"
```

Nothing here is a label, a key, or a callback. Each time a menu opens, its schema is **resolved** against the
actions registered then, and each row reads the rest from its action:

| A row's | Comes from |
|---|---|
| Label, icon | The action's `label` and `icon`, unless the leaf gives its own. An action with variants draws a row for each, under the variant's label; `id:variant` names one. |
| Shortcut | The first key the action is bound to, read back as Chapter 15's buttons read theirs. |
| Disabled state | The action's `enabled`, asked with the deps of the canvas the row would run in. The reason it refuses with is the row's tip. |
| Check mark | The action's `active`, for an action that has one. |
| Presence | An id no action is registered under draws no row, and `pref.actions` draws a row for each action registered in its group, so a menu follows the presets a canvas has. |

So a menu can be saved as JSON, and a row can do nothing a key or a button could not. A leaf that carries only a
`run` function is drawn as a disabled row, with a warning in a development build. To put a callback in a menu,
register it as an action first, as `commands.ts` has done for Stoat's own commands since Chapter 9 with
`defineAction`. For a command that reads no deps, `useCommand(id, label, run, options?)` is `defineAction` and
`useAction` in one call. The command that opens the palette, below, is one.

**A row can hold a value too.** Where a menu is given values to read and a function to write them with, a value
leaf is drawn as the control for its kind: a boolean is a checked row that toggles, an enum is a radio row for
each option, and a number is a row holding a field, edited in place. A group drawn `as: 'menu'` is a submenu, and
any other group's rows sit in line, set off by separators.
[Resolving](reference/05-input/21-menus-on-a-canvas.md#resolving-a-schema-drawn-as-rows) lists every leaf kind.

## Context menus

A right-click is a gesture, `contextMenu`, and what answers it is a binding like any other. The kit's
`menu.context` action binds it, with Shift+F10 and the ContextMenu key beside it, and came with `presets.edit` in
Chapter 17. The action draws nothing. It asks the **menu host**, which holds every declared menu, for the one that
fits what was right-clicked, and the host keeps the resolved rows as its open menu for a component to draw. Until
this step the host held no menus, so `menu.context` answered `NotApplicable` and a right-click did nothing: the
dispatcher suppresses the browser's own menu on a canvas either way.

What the host holds is a list of `MenuDef`s: an id, a schema, and a `when` that says what the menu is for.

```ts
--8<-- "stoat/src/steps/28-menus/menus.ts:context-menus"
```

**What was under the pointer.** The action classifies the point as Chapter 12's targets do, and the host opens
the first def whose `when` matches:

| Right-clicked | `bodyTarget` | `bodyKind` | Opens |
|---|---|---|---|
| Start | `'selected-body'` | `'box'` | `stoat.box` |
| Work | `'selected-body'` | `'group'` | `stoat.selection` |
| A link, the lane, or a picture | `'selected-body'` | Not `'box'` | `stoat.selection` |
| The page, the locked backdrop, or the workspace | `'empty'` | None | `stoat.canvas` |

- **A right-click selects first.** A shape that is not selected is selected before the menu opens, by Chapter 22's
  press target, which is why Work answers as its group. Every row then acts on what is under the pointer. A
  right-click on a member of the selection keeps the selection, and one that opens no menu puts it back.
- **`bodyKind` is the kind every selected node shares.** Chapter 21's routing entry gave a box the kind `box`, and
  this menu is the first thing in Stoat to route by it. A box and a link selected together share no kind, so they get
  `stoat.selection`.
- **Order is first match.** `stoat.box` comes before `stoat.selection`, whose `when` a box satisfies too. A def
  with no `when` opens only by id.
- **Defs that share an id are one menu.** Their rows follow one another with a separator between, which is how a
  tool or a preset adds rows to a menu declared elsewhere. A key two of them both declare throws.

A def is live while something declares it: a contribution's `menus` while it is installed on a canvas, a tool's
`menus` while that tool is active, or `useMenus(defs)` for a component's lifetime. Chapter 17 put Stoat's own
pieces in `stoatPreset`, so the context menus go there too, as one contribution carrying `CONTEXT_MENUS`:

```ts
--8<-- "stoat/src/steps/28-menus/preset.ts:contributions"
```

Stoat's two canvases each run the preset, so each declares the same defs. Their input scopes share one menu host,
which counts a def once however many canvases declare it, so its rows appear once. One host is also why one
`ContextMenuHost`, mounted beside the bar, is enough:

```tsx
--8<-- "stoat/src/steps/28-menus/Stoat.tsx:menu-hosts"
```

It takes no props, draws whichever menu is open in a portal over the page, and runs a row in the scope of the canvas
that opened it.

**A row knows where its menu opened.** A row run from a context menu passes its action the world point the menu
opened at, as the `world` param. Chapter 27's `clipboard.paste` lands at `world` when it is run with one, so
Paste from the page's menu puts the copy's top-left corner under the pointer, with nothing in Stoat to wire it. The
menu bar's Paste has no point to pass, and lands by the offset as the button does.

**Shift+F10 and the ContextMenu key** open the menu for the selection: the same pick, made from the selection
in place of a point, and `'empty'` with nothing selected. It opens at the middle of the selection, else the middle
of the view, with its first row highlighted. A long press that no other binding takes opens the menu too.

A menu the host opens reads actions and no values, so a value leaf at the top level of a `MenuDef` is left out.
[Menus on a canvas](reference/05-input/21-menus-on-a-canvas.md) has the whole path, and `useContextMenu`, which
opens a def by id from a DOM element.

## The menu bar

`MenuBar`, which Stoat has drawn since Chapter 9, takes a schema as a bar of titles: each top-level group drawn
`as: 'menu'` is a title, and its children are the title's menu. This step's bar shares runs with the context menus,
gains the Help title, and ends View with rows that hold values:

```ts
--8<-- "stoat/src/steps/28-menus/menus.ts:menu-bar-schema"
```

Edit reuses the runs the context menus use, so Undo in the page's menu and Undo under Edit are one leaf. Arrange's
runs are `ARRANGE_ROWS`, from `arrange.ts`: a context menu draws that group as a submenu, because `as: 'menu'` means
"a menu, wherever one fits", and the bar's title adds Move group and Turn group after its runs. View keeps Stoat's
own zoom commands, which the toolbar's glyphs run too.

The bar is a component of its own now, since its value rows need the preferences:

```tsx
--8<-- "stoat/src/steps/28-menus/StoatMenuBar.tsx:stoat-menu-bar"
```

- **Rows are resolved as a title opens**, against the registry around the bar, and run in the canvas last pressed,
  as Chapter 15 set out.
- **Value rows read and write through the props.** `values` holds each leaf's value by its dotted path and
  `onChange` writes one. `usePrefsState` reads both off Chapter 20's store.
- **An alias is a second place for a leaf.** A leaf of the kind `alias` names another leaf by its path, in the
  schema `over` gives, and draws that leaf's row. So Show rulers under View is the preference itself: it reads
  and writes `rulers.visible` in the store. An alias also keeps the conditions of the leaf it points at, so Snap to
  other boxes is disabled while Snap is off, by the `enableIf` Chapter 20 put on the group. `pref` has no builder for
  an alias, so the step writes the leaf out.
- **Access letters.** A group's or a leaf's `access` is the letter that reaches it from the keyboard, underlined
  in its label. F10 focuses the bar, the arrow keys walk its titles, and while focus is on a title, Alt with a
  title's letter opens its menu. In an open menu a row's letter chooses it with no modifier. Two titles declaring
  one letter throw.

The bar takes one schema, and assembling it is the app's job. The merging in this chapter belongs to the menu
host, whose defs merge by id. `@weasel-js/editor` builds a bar's schema from what an app's contributions file
under each title, which Chapter 32 covers.

## The command palette

A menu lists what its author put in it. `CommandPalette` is a dialog over the registry itself, with no schema. It
lists every registered action that runs at once, an entry for each variant, with the keys it is bound to and, where
`enabled` refuses, the reason. An ongoing action, which a gesture drives, is left out unless it has a settings form to
open. Typing narrows the list by label or by an action's `tags`, the arrow keys move the highlight, and Enter runs the
entry through the registry, in the canvas last pressed. The list follows the registry while the dialog is open.

The component is given `open` and `onOpenChange`: the app owns whether it is open. What opens it is one more
action, so a key, a row under Help, and the palette's own list all name it.

```tsx
--8<-- "stoat/src/steps/28-menus/CommandDialogs.tsx:palette-and-sheet"
```

`keys` takes bindings in the form `defaultBinding` does, here Mod+K between gestures. The palette needs no upkeep: an
action registered by any preset is in it. That is the case for registering a callback as an action even when one
button runs it.

## Shortcut sheets

The second half of that listing is the sheet. `ShortcutSheet` is Chapter 15's `describeShortcuts` as a dialog: every
key live in the registry, read back from the bindings in force, so a key a keymap rebinds reads rebound and no list
of keys is kept by hand. It lists each tool with the key that makes it active, under the tool sets passed as
`toolSets`; each action a pressed key runs, under its action group; and what a key held down keeps on, such as Space
for the hand tool.

`useShortcutSheetCommand(open)` registers the kit's `shortcuts.show` action on Shift+/. The sheet reads the
actions from the registry around it and is passed the tools to name: Stoat gives it the scope's tools, which its
tool palette reads too, and the palette's own set. A menu row prints its key as text; the palette and the sheet
draw it as keycaps. [Showing shortcuts](reference/05-input/09-keys.md#showing-shortcuts) lists the readers under
all three.

## The model underneath

None of these components decides how a menu behaves. `@weasel-js/menu` does, and it holds no DOM and no React. A
resolved menu is an array of `MenuEntry` rows: an item, a separator, a submenu, or a number, color, or text row
holding a value. `createMenuController` holds one open menu's state, which is the highlighted row at each open
level. A renderer hands it keys, hovers, and presses, and draws what it returns.

| The model decides | How |
|---|---|
| Keys | Arrows, Home, and End move the highlight, Enter chooses, and Escape closes the innermost level. A typed letter is an access letter first, then **typeahead**: the next row whose label starts with what was typed. |
| Submenus | One opens after the pointer rests on its row. While it is open, the **grace triangle** from the pointer to the submenu's near edge holds back a hover on the rows between, so a diagonal move reaches the submenu. |
| Placement | Pure functions from a panel's size and the viewport: below and right of the point, flipped on an axis that does not fit, a submenu beside its row. |
| Dismissal | A press or a wheel outside, the window losing focus, or a resize. |
| Choosing | The menu closes, and then the row runs, so an action that opens a dialog finds the menu gone. |

[Menus](reference/11-app-chrome/05-menus.md) has each rule.

## Menus drawn on the canvas

With the behavior in the model, a second renderer needs little. `ContextMenuHost` draws DOM over the page. A surface
with no DOM over it draws the same open menu on the canvas: `attachMenuHost(hud, host)` from `@weasel-js/hud` draws it
as a widget of the HUD, the layer of controls drawn on the canvas itself, which Chapter 30 covers. The declared menus,
the pick, and the resolved rows are unchanged, since the host is the same one, and the widget runs on the same
controller and placement functions, in canvas pixels. A few rows differ: a number row is a pair of step chips held to
repeat where the DOM has a typed field, and access letters work without being underlined. Stoat keeps the DOM
renderer. [Drawing on the canvas](reference/05-input/21-menus-on-a-canvas.md#drawing-on-the-canvas) has the options.

## Testing the step

```tsx
--8<-- "stoat/src/steps/28-menus/Stoat.browser.test.tsx"
```

A right-click on Start selects it and opens the menu declared for a box, whose Paste row is disabled while the action
refuses, and choosing Paint adds one entry. Paste from the page's menu lands at the point the menu opened at, and
Shift+F10 opens the box's menu with its first row highlighted. In the bar, a row shows its action's key with none in
the schema, and Show rulers changes the preference and the canvas with it. The palette runs what a typed search
finds, and the sheet lists a tool's key and an action's. Menus and dialogs are drawn in portals, so the tests look
for them in the whole page.
