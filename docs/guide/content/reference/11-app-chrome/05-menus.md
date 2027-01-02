---
packages: [menu]
---

# 11.5 Menus

A menu in weasel is a list of **entries** (`MenuEntry`) and a **controller** that runs one open menu over them: the
highlight, the open submenus, keys, typeahead, and the values edited in its rows. Both are plain data and functions
in `@weasel-js/menu`. Two renderers draw the same model: the UI kit's DOM panels, and a widget the HUD draws on a
canvas. Neither keeps its own copy of the behavior, so a key does the same thing in both.

| Import | Needs | Carries |
|---|---|---|
| `@weasel-js/menu` | `@weasel-js/gestures`, `@weasel-js/quantity`, `@weasel-js/registry`, and `@weasel-js/ui-input`, as dependencies. No React. | The entry types, `isRow`, `isChoosable`, `entriesAt`; `createMenuController` and its timing constants; `keyStep`, `firstRow`, `typeaheadMatch`, `accessLetter`, `accessMatch`; `placeMenu`, `placeMenuUnder`, `placeSubmenu`; `inTriangle`; `attachMenuDismiss`; `withLinks`; `menuNumberDisplay`, `menuNumberText`, and `menuNumberCanStep`. |

The package has the root entry only. It is tier `base`: core reaches it through `@weasel-js/routing`. Its own code
names no `window`, `document`, or `navigator`. `attachMenuDismiss` takes anything with a `Window`'s
`addEventListener` and `removeEventListener`, a number's default locale is read through `globalThis.navigator`
and falls back to `en-US`, and timers go through an injectable `Scheduler`.

Neighbors: declaring a menu as data (`MenuDef`), the menu host that holds the one open menu, opening a menu from a
right-click, and which action a row runs are [§5.21](../05-input/21-menus-on-a-canvas.md); actions are
[§5.3](../05-input/03-actions.md). The list keys, typeahead buffer, and scheduler the controller is built on are
`@weasel-js/ui-input`, [§11.2](02-headless-behavior.md). The rest of the UI kit is [§11.1](01-the-ui-kit.md),
icons [§11.4](04-icons.md), and the HUD's other widgets
[§11.6](06-widgets-on-the-canvas.md). Number display and units are
[§2.5](../02-foundations/05-numbers-with-units.md). The prefs schema a menu is written in is
[§12.1](../12-settings/01-schemas.md), and one schema drawn on every surface
[§12.4](../12-settings/04-one-schema-every-surface.md).

## A headless model

### Entries

`MenuEntry` is a union on `kind`. Every entry has a `key`, unique among its siblings: a redraw matches rows by it.

| Kind | Type | What it is |
|---|---|---|
| `'item'` | `MenuItemEntry` | A row that runs `run()` when chosen. |
| `'separator'` | `MenuSeparatorEntry` | A rule between groups of rows. Only `kind` and `key`; never highlighted. |
| `'submenu'` | `MenuSubmenuEntry` | A row that opens `entries: readonly MenuEntry[]` as the next level. |
| `'number'` | `MenuNumberEntry` | A number edited in place, written through `set(value: number)`. |
| `'color'` | `MenuColorEntry` | A color, `#rrggbb` or `#rrggbbaa`, written through an optional `set(value: string)`. |
| `'text'` | `MenuTextEntry` | A line of text edited in place, written through `set(value: string)`. |

`MenuRowEntry` is every kind but the separator: an entry the highlight can land on.

Fields on the rows, all optional except `label` and, on value rows, `value`:

| Field | On | Meaning |
|---|---|---|
| `label` | every row | The row's text. Typeahead searches it. |
| `icon` | item, submenu, number, text | `unknown`: opaque to the model; each renderer knows what it can draw. |
| `disabled`, `disabledReason` | every row | A disabled row cannot be chosen. The reason is a sentence, or a symbolic code a renderer maps to words, such as `ActionDisabledReason`. |
| `access` | every row | The access letter, compared ignoring case. |
| `description` | item, submenu | What the row does, shown as a hint. |
| `grade` | item, submenu | A `Grade`: `'danger'` for a row that destroys something, drawn in its grade's color. |
| `shortcut` | item, submenu | `ShortcutInput` drawn as chips, or a string printed as written. |
| `checked` | item | `undefined` for a row with no on/off state. |
| `radio` | item | `true` for a checked row that is one of a set held by exactly one, as an enum's options are. |
| `href` | item | Where choosing the row goes; see `withLinks`. |
| `current` | item | The row for the page that is open, or the place the reader is at. |
| `depth` | item | How many steps in the row starts, in a menu that lists a tree. |
| `keepOpen` | item | Choosing the row runs it and leaves the menu open. |
| `value` | number, color, text | What the row held when the menu opened; `undefined` for none. |

A number row's value fields are all in the units shown:

| Field | Default | Meaning |
|---|---|---|
| `min`, `max` | none | Bounds `setNumber` and stepping hold to. |
| `step` | `1` | What one step adds. |
| `suffix` | none | The unit after the value, as the unit catalog writes it (`'°'`, `'px'`). |
| `display` | every decimal it has | A `Display`: how the value shows, and reads back where it is typed. |
| `endless` | none | An `Endless`: the ends that stand for infinity, one step past `min` or `max`. |
| `infinity` | `∞` | An `InfinityText`: the word infinity shows as. |
| `accepts` | none | A `UnitTable` of units a renderer with a field reads typed, each mapped to its factor into the unit shown (`{ mm: 0.1, cm: 1 }`). |

A color row takes `alpha?: boolean` (offer opacity, and write `#rrggbbaa`). Without `set` it is read-only, and a
renderer with no color picker draws every color row read-only. A renderer with no text entry draws a text row
read-only.

| Function | Signature | Returns |
|---|---|---|
| `isRow(e)` | `(MenuEntry) => e is MenuRowEntry` | True for anything but a separator. |
| `isChoosable(e)` | `(MenuEntry) => e is MenuRowEntry` | True for a row a click acts on: not a separator, not disabled, and for a color row, one with a `set`. |
| `entriesAt(root, stack, level)` | `(readonly MenuEntry[], readonly (number | null)[], number) => readonly MenuEntry[]` | The entries shown at `level`, following `stack` down from `root`. Empty when the path does not lead to a submenu. |

### The controller

`createMenuController(opts)` returns the `MenuController` for one open menu. Its state is a `MenuStack`,
`readonly (number | null)[]`: the highlighted index at each open level, its length the number of levels open.

| `MenuControllerOptions` | Type | Default | Meaning |
|---|---|---|---|
| `entries` | `readonly MenuEntry[]` | required | The top level. |
| `highlightFirst` | `boolean` | `false` | Highlight the first row at open, as a keyboard open does. |
| `onClose` | `() => void` | required | The menu is done: an item was chosen, or it was dismissed. |
| `beforeClose` | `() => void` | none | Called before the chosen item runs, while value rows still take a write: where a host commits what is typed into its fields. |
| `onEdge` | `(dir: -1 | 1) => void` | none | An arrow ran off the menu: back from the first level (-1), or forward from a row with no submenu (1). |
| `onEdit` | `(level, index) => void` | none | Enter or Space on an enabled number, text, or color row, with no typeahead search taking the key: open its field or picker. |
| `scheduler` | `Scheduler` | `timerScheduler` | Clock and timer. |

`Scheduler` is `{ now(): number; set(fn, ms): () => void }`, re-exported from `@weasel-js/ui-input`;
`timerScheduler` is `Date.now` and the registry's `after`. Inject one to control time in tests or a headless host.

| Member | Signature | Rule |
|---|---|---|
| `stack()` | `() => MenuStack` | The current stack. A new array whenever anything moves. |
| `entriesAt(level)` | `(number) => readonly MenuEntry[]` | `entriesAt(root, stack(), level)`. |
| `key(key, dir?)` | `(string, MenuDirection) => boolean` | Whether the key was the menu's. `dir` is the inline direction the menu is laid out in. |
| `hover(level, index, point?)` | `(number, number | null, Point) => void` | The pointer is over row `index` of `level`, or over none of its rows. |
| `press(level, index)` | `(number, number) => void` | A click: chooses an item, opens a submenu, highlights a value row. |
| `collapse(level)` | `(number) => void` | Closes every panel past `level`, keeping `level`'s highlight: for a submenu whose row scrolled out of sight. |
| `setPanel(level, rect)` | `(number, MenuRect) => void` | Where `level`'s panel is, for the grace triangle. |
| `numberValue(e)`, `textValue(e)`, `colorValue(e)` | `(entry) => value | undefined` | What a value row holds now: the last value set while the menu is open, else its `value`. |
| `setNumber(e, v)`, `setText(e, v)`, `setColor(e, v)` | `(entry, value) => void` | Write a value row. The menu stays open; subscribers hear it. |
| `spin(e, key)` | `(MenuNumberEntry, string) => boolean` | Step a number row by an arrow, Page Up or Down, Home, or End. False for any other key, and when the row takes no write. |
| `setEntries(entries)` | `(readonly MenuEntry[]) => void` | Redraw the open menu with new entries. |
| `subscribe(fn)` | `(() => void) => () => void` | Hears every change. |
| `dispose()` | `() => void` | Stops the controller without calling `onClose`. |

| Constant | Value | Meaning |
|---|---|---|
| `SUBMENU_OPEN_MS` | `200` | How long the pointer rests on a submenu row before its panel opens. |
| `DIAGONAL_GRACE_MS` | `300` | How long a move toward an open submenu keeps it open while the pointer crosses other rows. |
| `TYPEAHEAD_RESET_MS` | `500` | The gap after which typing starts a new search. Re-exported from `@weasel-js/ui-input`. |

- **Choosing closes, then runs.** Choosing an enabled item calls `beforeClose`, marks the menu closed, cancels its
  timers, calls `onClose`, and only then calls `run()`. An item with `keepOpen` moves the highlight to itself,
  runs, and notifies, and the menu stays open. A disabled item does nothing.
- **A closed controller is inert.** After it closes or is disposed, `key` returns false, every other input is
  ignored, no value row takes a write, and no pending timer fires. `dispose` also drops every subscriber.
- **Value writes are guarded.** A write to a disabled row, a row with no `set`, or a closed menu is dropped, and so
  is a write of the value held now. The new value is held before `set` runs, so a host reading the row back
  inside `set` sees it; if `set` throws, the old value is restored and the error rethrown. `setNumber` holds the
  value to the row's bounds and drops `NaN`.
- **A number row with no value steps from below.** Its first step up lands on `min`, or steps from 0 with no `min`.
- **A redraw keeps place by key.** `setEntries` carries each level's highlight and every open submenu to the row of
  the same key; where a row is gone, the level above keeps its row and anything under it closes. A value row keeps
  what was set while open, unless the redrawn row brings a `value` other than the one it opened with, which is
  newer. A hover the grace triangle is holding back moves with its row.

### Keys

`key` runs one key through three readers, in order:

1. **Navigation** (`keyStep`), unless a typeahead search is under way and the key, one character, extends it to a
   row. Space typed mid-search is part of the search.
2. **An access letter**, for a one-character key that is not a space.
3. **Typeahead**, for any other one-character key.

A key none of them takes returns false, for the host to pass on.

| Key | Effect |
|---|---|
| ArrowUp, ArrowDown | Move the highlight to the previous or next row, skipping separators, wrapping at the ends. From no highlight, the last or first. |
| Home, End | The first or last row. |
| ArrowRight (ArrowLeft under `'rtl'`) | Opens the highlighted submenu with its first row highlighted; on any other row, an `edge` with `dir` 1. |
| ArrowLeft (ArrowRight under `'rtl'`) | Closes the innermost submenu; on the first level, an `edge` with `dir` -1. |
| Escape | Closes the innermost submenu; on the first level, closes the menu. |
| Tab | Closes the menu. |
| Enter, Space | On an enabled submenu, opens it; on an enabled item, chooses it; on an enabled value row, an `edit`. |
| `+`, `=`, `-` | On an enabled number row, steps it up (`+`, `=`) or down (`-`). Anywhere else they are typed. |

`keyStep(root, stack, key, dir = 'ltr')` is that table alone, as a pure function returning
`{ stack, effect, handled }`. `KeyEffect` is `{ kind: 'none' }`, `'choose'` (`level`, `index`), `'close'`, `'edge'`
(`dir`), `'step'` (`level`, `index`, `dir`), or `'edit'` (`level`, `index`). `firstRow(entries)` is the index of
the first row that is not a separator, or null. An edge's `dir` is forward (1) and back (-1) in reading order under
either direction.

**Access letters.** `accessLetter(access)` is the one character a declared letter stands for: its first once
composed to NFC, so `e` + U+0301 is `é`, folded as search folds text (the registry's `foldText`). `accessMatch(entries,
key)` is the index of the first row declaring `key`, folded alike, disabled rows included; null for none. On a match,
an enabled item is chosen; an enabled submenu opens with its first row highlighted; an enabled value row is
highlighted, since it has nothing to run (Enter then edits it). A disabled row matches and does nothing, so its
letter does not fall through to typeahead.

**Typeahead.** `typeaheadMatch(entries, from, query)` is the row a typed `query` lands on, searching labels forward
from `from` with wrap and skipping separators. A one-letter query starts after the highlight, so repeating a letter
cycles; a longer one starts at it, so typing on keeps the match. Typing the same letter over again searches that
one letter. A key that moves the stack clears the search.

### The pointer and the grace triangle

- **Hover highlights.** `hover(level, index)` moves the highlight at `level` and closes what was open below it. A
  separator, and `null`, are over no row; `null` clears the highlight only at the innermost level.
- **Submenus open after a rest.** Resting on an enabled submenu row for `SUBMENU_OPEN_MS` opens it. `press` opens it
  at once.
- **The grace triangle.** With a submenu open, a hover over another row of its parent is held back when the pointer
  lies in the triangle from the last point it was seen at to the near edge of the submenu's panel (the edge facing
  the parent, from `setPanel`). The held hover applies after `DIAGONAL_GRACE_MS` unless the pointer reaches the
  submenu first. A key that moves the menu forgets the last point.

`inTriangle(p, a, b, c)` is whether `p` lies in triangle `abc`, edges included. A triangle flattened to a segment or a
point holds only what lies on it.

### Placement

Every placement works in viewport CSS pixels, as `getBoundingClientRect` reports them, and returns the panel's
top-left `Point`. `MenuSize` is `{ width, height }`; `MenuRect` is `{ x, y, width, height }`; `MenuDirection` is
`'ltr' | 'rtl'`; `MenuSide` is `'top' | 'bottom' | 'left' | 'right'`.

| Function | Signature | Rule |
|---|---|---|
| `placeMenu` | `(size, anchor: Point, bounds: MenuRect, dir = 'ltr') => Point` | Down and right of `anchor` (left under `'rtl'`), flipped on an axis that does not fit, shifted inside `bounds` when neither side fits. |
| `placeSubmenu` | `(size, row: MenuRect, bounds, dir = 'ltr') => Point` | Beside `row`, right first (left under `'rtl'`), the other side if that does not fit; top-aligned with the row and shifted up to stay inside `bounds`. |
| `placeMenuUnder` | `(size, under: MenuRect, bounds, side = 'bottom', dir = 'ltr') => Point` | On `side` of the button at `under`, flipped to the opposite side when it does not fit. Above or below, left-aligned with the button, right-aligned when that does not fit (right-aligned first under `'rtl'`); beside, top-aligned and shifted up to stay inside `bounds`. |

### Dismissal

`attachMenuDismiss(target, opts)` attaches the triggers every weasel menu closes on, and returns a detach.
`target` is a `MenuDismissTarget<E>`: the listener side of a `Window`.

| Trigger | Listener | Closes when |
|---|---|---|
| A press | `pointerdown`, capture | `outside(e)` is true. Off with `press: false`, for a host whose own focus handling already closes on one. |
| A wheel | `wheel`, capture, passive | `outside(e)` is true. |
| Blur | `blur` | Always, unless `keepOnBlur()` returns true at the blur. |
| Resize | `resize` | Always. |

`MenuDismissOptions<E>` is `{ outside(e): boolean; close(): void; press?: boolean; keepOnBlur?(): boolean }`;
`press` defaults to true.

### Links and number text

| Function | Signature | Returns |
|---|---|---|
| `withLinks(entries, navigate)` | `(readonly MenuEntry[], (href: string) => void) => MenuEntry[]` | Copies of `entries` in which an item with `href` runs its own `run`, then `navigate(href)`. Recurses into submenus. |
| `menuNumberDisplay(e)` | `(Pick<MenuNumberEntry, 'display' | 'infinity'>) => Display` | The row's `display`, by default every decimal it has (up to 20, ungrouped), with its word for infinity. |
| `menuNumberText(value, e?, locale?)` | `(number | undefined, Pick<...>, string) => string` | The value as a renderer with no field prints it: in `menuNumberDisplay`, in `locale` (default the browser's language, else `en-US`), then the unit, which an infinity goes without. A dash for `undefined`. |
| `menuNumberCanStep(e, value, dir)` | `(MenuNumberEntry, number | undefined, 1 | -1) => boolean` | Whether a step that way moves the row anywhere. A row with no value steps as `spin` does. |

## A menu holds no code

An entry's `run` and `set` are functions, but the menus an app declares are not written as entries. They are
`MenuDef`s whose `menu` is a prefs group, and `@weasel-js/routing` resolves the group into entries when a menu opens
([§5.21](../05-input/21-menus-on-a-canvas.md#resolving-a-schema-drawn-as-rows)). In that schema a row names a
registered action by key, `id` or `id:variant`, in a `PrefAction`'s `action`. A leaf that carries only `run` is drawn
as a disabled row, so that every menu can be saved as data. An app turns a callback into an action with `useCommand`
(`@weasel-js/routing`), which registers it on the nearest `<ActionsProvider>`.

A group drawn `as: 'menu'` (`PrefGroupAs`) is drawn as a menu wherever one fits: on a bar, a button opening its
contents; in a menu, a submenu; in a panel, a titled box. The same schema therefore draws as a context menu, a menu
bar, a bar's menu button, or a form ([§12.4](../12-settings/04-one-schema-every-surface.md)).

`@weasel-js/menu` sees none of this: it imports nothing from routing or prefs. Routing imports its types, and
`MenuOpenRequest`'s `under` and `side` are its `MenuRect` and `MenuSide`. Entries can also be built by hand where no
schema is involved, as `<MenuButton entries>` takes them.

## Two renderers

| | DOM | HUD |
|---|---|---|
| Package | `@weasel-js/ui` | `@weasel-js/hud` |
| Mounted by | `ContextMenuHost`, and every kit button that opens a menu | `attachMenuHost(hud, host, options?)` |
| One controller per | open menu (`OpenMenu.seq`) | open menu (`OpenMenu.seq`) |
| Draws | One `role="menu"` panel per open level, in a portal | One widget whose panels are draw commands on the canvas |
| Placement | `placeMenu`, `placeMenuUnder`, `placeSubmenu` in viewport pixels | The same functions, in canvas CSS pixels |
| Dismissal | `attachMenuDismiss` on the panel's window | `attachMenuDismiss` on the canvas's window |
| Number rows | A field with its unit, typed into | Step chips held to repeat, and `+`, `=`, and `-` |
| Text rows | A field | A text editor of the HUD's own |
| Color rows | A swatch and hex; a color field in a popover | A submenu of palette swatches and a hex text row |
| Access letters | Underlined in the label | Work, not drawn |
| Inline direction | Read from the panel's element | Always `'ltr'` |

Both build their controller with `highlightFirst` set when `OpenMenu.source` is `'keyboard'`, run the entries
through `withLinks` with `window.location.assign`, and hand a redraw of the same menu to `setEntries` rather than
building a new controller. The host and `OpenMenu` are [§5.21](../05-input/21-menus-on-a-canvas.md#the-menu-host).

### The DOM's { .react }

`packages/ui/src/components/Menu/` draws a menu as React components. Exported: `ContextMenuHost` and
`useContextMenu` ([§5.21](../05-input/21-menus-on-a-canvas.md#drawing-in-the-dom)). The rest is internal to the kit.

| File | Takes from the model | Adds |
|---|---|---|
| `ContextMenuHost.tsx` | `createMenuController`, `withLinks` | `OpenPanels`, the controller's owner and the panels of one open menu, used by the host and by every menu button. It wires `beforeClose` to commit the rows' drafts, `onEdit` to each panel's field or picker, and gives focus back when the last menu closes. |
| `MenuPanel.tsx` | `placeMenu`, `placeMenuUnder`, `placeSubmenu`, `setPanel`, `collapse`, `key` | A `role="menu"` panel with `aria-activedescendant` on the highlighted row. Every key stops at the panel; a key held with Ctrl, Meta, or Alt (but not AltGr) or composed by an input method is not the menu's. It places itself again when it or a panel above it resizes, and a submenu on any scroll; a submenu whose row is out of sight collapses. |
| `MenuRow.tsx` | `isChoosable`, the entry's fields | Rows as `div`s with `menuitem`, `menuitemcheckbox`, or `menuitemradio`; an item with `href` is an `a`, which a Meta, Ctrl, Shift, or middle click leaves to the browser. A disabled row's reason, else its description, is its tip and `aria-description`. |
| `MenuValue.tsx` | `numberValue`, `setNumber`, `textValue`, `setText`, `menuNumberDisplay` | `MenuNumberValue`, a unit field; `MenuTextValue`, a text input written on Enter or blur, restored on Escape. |
| `MenuColorValue.tsx` | `colorValue`, `setColor` | A swatch and hex, and the kit's color field in a popover beside the row while picking. |
| `AccessLabel.tsx` | `accessLetter` | The label with the first grapheme cluster matching its access letter underlined. |
| `useDismiss.ts` | `attachMenuDismiss` | Blurs a field inside the menu as it closes, so it commits; keeps the menu open while a native color input holds focus. |
| `useMenuTrigger.tsx`, `menuUnder.ts` | `MenuEntry`, `MenuSide` | A button's opening logic: `OpenPanels` under the button, a press on the open button closing it for good, and focus coming back to the button. |

`MenuBar` (`MenuBar/`), `MenuButton` (`MenuButton/`), and `BarMenu` (`Bar/menus/BarMenu.tsx`) draw through
`OpenPanels`. `MenuBar` takes a `schema` whose top-level groups drawn `as: 'menu'` are its titles, with `values`,
`onChange`, `over`, `label` (default `'Menu bar'`), and `accessChord` (default `{ alt: true }`, live only while
focus is on a title). `MenuButton` takes flat `items` or model `entries`, the latter as an array or a function
called each time it opens. `BarMenu` is a bar's cell for a group drawn `as: 'menu'`, resolved each time it opens.

### The HUD's

`packages/hud/src/menu/` draws a menu on the canvas without the DOM. Exported: `attachMenuHost`,
`createMenuWidget`, `MenuWidget`, `MenuWidgetOptions`, `AttachMenuHostOptions`, `MenuIcons`, `DEFAULT_MENU_PALETTE`,
and `textWidth`. The options are in [§5.21](../05-input/21-menus-on-a-canvas.md#drawing-on-the-canvas).

| File | Takes from the model | Adds |
|---|---|---|
| `attachMenuHost.ts` | `attachMenuDismiss` | Keeps one widget for the host's open menu, focused while open, and gives focus back on close. |
| `menuWidget.ts` | `createMenuController`, `withLinks`, `isChoosable` | The widget: pointer events to `hover` and `press`, keys to the text row being typed into and then to `key`. Only a release after a press inside chooses, so the release of the press that opened the menu does not. It claims the canvas's gestures while open. |
| `placePanels.ts` | `placeMenu`, `placeMenuUnder`, `placeSubmenu`, `setPanel` | Places each level once, when it opens, and again on a new font, theme, or canvas size. Panels are sized by `@weasel-js/ui-logic`'s `measureMenuPanel`, from the tokens the DOM menu's stylesheet uses. |
| `accessibleMenu.ts` | `stack`, `entriesAt`, `isChoosable`, `menuNumberText` | The open menu as the accessibility tree the DOM panels show, labeled `'Context menu'`. |
| `valueRows.ts`, `chipRepeat.ts` | `menuNumberCanStep`, `spin` | A number row's minus chip, value cell, and plus chip; a chip with nowhere to step is muted, and a held chip repeats on `@weasel-js/ui-input`'s timing. |
| `colorPicker.ts` | `setColor` | Turns each writable color row into a submenu of `palette` swatches (`keepOpen` radio items) and a hex text row. |
| `textEdit.ts`, `typedLine.ts`, `segments.ts`, `textWidth.ts` | `MenuTextEntry`, `setText` | Typing into a text row on the canvas: caret, selection, word and cluster steps, composition, and bidi order. |
| `panelCommands.ts`, `menuEnv.ts` | the entry's fields | Draw commands for one panel; a current row's label is bold. |

## Read from

`packages/menu/package.json`, `README.md`, and in its `src/`, `index.ts`, `entries.ts`, `controller.ts`,
`hover.ts`, `carryStack.ts`, `heldValues.ts`, `keys.ts`, `keyPlan.ts`, `typeahead.ts`, `access.ts`, `triangle.ts`,
`placement.ts`, `dismiss.ts`, `links.ts`, `numberText.ts`, and `numberValues.ts`;
`packages/ui-input/src/scheduler.ts`, `typeahead.ts`, and `list.ts` (`firstStop`, `stepStop`, `rovingKey`,
`arrowDir`); `packages/quantity/src/localized.ts` (`defaultLocale`); `packages/prefs/prefs-kernel/src/groups.ts` (its head)
and `action.ts`; `packages/routing/src/interactions/actions/useCommand.ts` (its doc comment);
`packages/ui/src/components/Menu/ContextMenuHost.tsx`, `MenuPanel.tsx`, `MenuRow.tsx`, `MenuValue.tsx`,
`MenuColorValue.tsx`, `AccessLabel.tsx`, `useDismiss.ts`, `useMenuTrigger.tsx`, `menuUnder.ts`, and `index.ts`;
`packages/ui/src/components/MenuBar/MenuBar.tsx` (its props) and `menuBarHandle.ts`,
`MenuButton/MenuButton.tsx` (its props), and `Bar/menus/BarMenu.tsx` (its props); `packages/hud/src/index.ts`, and in
`packages/hud/src/menu/`, `attachMenuHost.ts`, `menuWidget.ts`, `accessibleMenu.ts`, and the heads of
`colorPicker.ts`, `chipRepeat.ts`, `valueRows.ts`, `placePanels.ts`, `panelCommands.ts`, `menuEnv.ts`, `textEdit.ts`,
`typedLine.ts`, `segments.ts`, and `textWidth.ts`; `packages/ui-logic/src/menuPanel.ts` (its heads); and
`scripts/guide-package-map.mjs` (2026-12-13).

Not yet covered here, and still to be read from the source: `MenuBar`'s pointer and keyboard behavior
(`useMenuBarKeys.tsx`, `useMenuBarFocus.ts`, `menuBarTitles.ts`); the HUD text editor's keys in full
(`textEdit.ts`); the HUD panel metrics and row layout (`@weasel-js/ui-logic`'s `menuPanel.ts`); and the other
producers of entries (`packages/labkit/src/chrome/headerMenuEntries.ts`, `packages/ui/src/components/Run/run.tsx`,
`packages/ui/src/components/ToolRail/RailStack.tsx`).
