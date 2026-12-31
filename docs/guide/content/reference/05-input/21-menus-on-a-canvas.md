---
packages: [routing, core, ui, hud, gestures, editing, editor]
---

# 5.21 Menus on a canvas

A **context menu** on a canvas is three things kept apart. The `contextMenu` gesture is how the request
arrives: a right-click, a held touch nobody else wanted, or the keyboard's menu key. The `menu.context` action is
what to do about it: work out what the request landed on and ask the **menu host** to open a menu for that. A
**menu definition** (`MenuDef`) is the menu itself, as data: a prefs schema whose rows name registered actions,
picked by what was hit. The host resolves the definition into rows and holds the one open menu; a renderer draws
it, in the DOM or on the canvas.

| Import | Carries | React |
|---|---|---|
| `@weasel-js/routing` | The definition types (`MenuDef`, `MenuWhen`, `MenuHit`, `OwnedMenuDef`, `MergedMenuDef`), `mergeMenuDefs`, `mergedMenuSchema`, `pickMenu`, `resolveMenu`, `resolveSchemaMenu`, `createMenuHost`, and the types `MenuHost`, `MenuOpenRequest`, `OpenMenu`, `MenuSources`, `MenuCustomAt`, and `MenuAccess`. The `menuHost` dep is declared on its `DepSchema`. | An optional peer; none of these needs it. |
| `@weasel-js/routing/react` | `useMenuHost` and `useMenus`. | Yes. |
| `@weasel-js/gestures` | `ContextMenuSpec` and `ContextMenuEvent`. | No. |
| `@weasel-js/core` | `contextMenuAction` and `openContextMenu`, and, re-exported, `useMenuHost`, `useMenus`, `resolveSchemaMenu`, and the types `MenuDef`, `MenuHit`, `MenuHost`, `MenuOpenRequest`, `MenuSources`, `MenuCustomAt`, `MenuAccess`, and `OpenMenu`. | A required peer. The action needs none; the hooks and `<SceneCanvas>` do. |
| `@weasel-js/editing/presets` | `contextMenu`, the preset bringing `contextMenuAction` (with the selection preset). `edit` includes it. | A required peer. |
| `@weasel-js/ui`, `@weasel-js/ui/components/Menu` | `ContextMenuHost` and `useContextMenu`. | Yes, with `react-dom`. |
| `@weasel-js/hud` | `attachMenuHost`, `AttachMenuHostOptions`, `createMenuWidget`, `MenuWidget`, and `MenuWidgetOptions`. | These need none; `@weasel-js/core` and React are required peers of the package. |
| `@weasel-js/editor` | `EDITOR_CONTEXT_MENUS` and `EDITOR_CONTEXT_MENUS_CONTRIBUTION`. | Yes. |

The headless menu model the rows are made of (`MenuEntry`, the controller, placement, typeahead, the submenu
grace triangle) is `@weasel-js/menu`, [§11.5](../11-app-chrome/05-menus.md). Widgets on the canvas are
[§11.6](../11-app-chrome/06-widgets-on-the-canvas.md). The prefs schema a menu is written in is
[§12.1](../12-settings/01-schemas.md), and a group drawn `as: 'menu'` beside its other surfaces is
[§12.4](../12-settings/04-one-schema-every-surface.md). Gesture kinds are [§5.1](01-gestures.md#kinds), how a
`contextmenu` event is recognized and matched [§5.2](02-recognizing-and-matching.md), actions
[§5.3](03-actions.md), deps [§5.4](04-deps-dependencies.md), bindings [§5.5](05-bindings.md), the dispatcher's
channels [§5.6](06-the-dispatcher.md#channels), input scopes [§5.10](10-input-scopes.md), contributions
[§5.13](13-contributions.md), and presets [§5.14](14-presets.md). The editor frame's menu bar and shell are
[§13.1](../13-app-frames/01-the-editor-frame.md). The guide's chapter is
[28. Menus and commands](../../28-menus-and-commands.md).

## The path of one menu

| Step | Who | What happens |
|---|---|---|
| Request | The dispatcher's channels | A `contextmenu` event, or a key event for Shift+F10 or the ContextMenu key. |
| Match | A binding | `menu.context`'s default bindings match it ([§5.5](05-bindings.md)). |
| Hit | `contextMenuAction` | Classifies the point (or the selection, from the keyboard) as a `MenuHit`, selecting the shape under a right-click first. |
| Pick | `MenuHost.open` | Merges the live `MenuDef`s and picks one by id or by its `when`. |
| Resolve | `resolveMenu` | Draws the def's schema as `MenuEntry` rows against the registered actions. |
| Hold | The host | Keeps the result as its `OpenMenu` and notifies subscribers. |
| Draw | `ContextMenuHost` or `attachMenuHost` | Draws the open menu and closes it through the host. |

## The gesture

| Spec | Fields | Matches |
|---|---|---|
| `ContextMenuSpec` | `kind: 'contextMenu'`, `target?`, `mods?`, `phase?` | A `contextmenu` event whose modifiers and target match. |

`ContextMenuEvent` (`kind: 'contextmenu'`) carries `target?`, the world point `x?`, `y?`, the client point
`clientX?`, `clientY?`, and the classification `affordance?`, `bodyTarget?`, and `bodyKind?`. The client point is
there because a menu is DOM placed at the pointer.

A `contextmenu` event reaches the dispatcher four ways:

| Source | Raised by | Rule |
|---|---|---|
| A secondary press released in place | The pointer recognizer | A secondary press that never crossed the drag threshold dispatches a `contextmenu` at the press. On an Apple platform Ctrl with the primary button is a secondary press (`isContextPress`). A secondary press that dragged opens no menu. |
| A held touch or pen | The pointer recognizer | A long-press that no binding handles is dispatched again as a `contextmenu`, so `contextMenu` bindings work under a finger. |
| The browser's own `contextmenu` | The `contextMenu` channel | Where the pointer channel did not take the press (it takes a secondary press only where something could drag it), and for the ContextMenu key. The event is classified at its point and dispatched. |
| A native menu for a press already taken | The `contextMenu` channel | Swallowed: a touch or pen hold the dispatcher is timing, or a secondary press the pointer channel took, whose menu arrives while held (macOS, Linux) or within 500 ms of the release at the same point (Windows). That press has opened its own menu or dragged. |

- **The native menu is always suppressed** while the dispatcher's `contextMenu` channel is on: its handler calls
  `preventDefault` on every `contextmenu` before anything else. Turn the channel off
  (`DispatcherChannels.contextMenu: false`) to leave the browser's menu in place.
- **A handled event is taken**, so an outer dispatcher does not dispatch it again.
- **The channel activates the scope first**, so the menu's rows resolve through the scope that was right-clicked.

## The action: `menu.context`

`contextMenuAction` is an immediate action ([§5.3](03-actions.md)):

| Field | Value |
|---|---|
| `id` | `'menu.context'` |
| `label` | `'Show Context Menu'` |
| `defaultBinding` | `{ kind: 'contextMenu' }` as `menu.context.contextMenu`; `{ kind: 'key', key: 'F10', mods: { shift: true }, phase: BETWEEN_GESTURES }` as `menu.context.key`; `{ kind: 'key', key: 'ContextMenu', phase: BETWEEN_GESTURES }` as `menu.context.menuKey`. |
| `requires` | `menuHost`, `selection`, `scene`, `poseDescriptor`, `view`, `worldToClient`, `hitAt`, `kindOfNode`, `enteredGroup` |
| `enabled` | True when `menuHost.has(...)` says a menu would open for the hit at the point; otherwise `ActionDisabledReason.NotApplicable`. |
| `invoker` | `openContextMenu(deps, params)`; returns `'pass'` when nothing opened. |

A disabled or passing `menu.context` leaves the press to whatever else is bound, so a right-click where no menu
answers still reaches another binding.

| Name | Signature | Returns |
|---|---|---|
| `openContextMenu(deps, params?, anchorOf?)` | `(ActionDeps, Record<string, unknown>, (ActionDeps) => Point | null) => boolean` | Whether a menu opened. `false` with no `menuHost` dep. |

`openContextMenu` takes the pointer path when `params` carry a numeric `clientX` and a `world` point (the
dispatcher's `ImmediateParams` for a `contextmenu`), and the keyboard path otherwise.

- **Pointer.** The hit is taken at `world` through the `hitAt` dep. Empty canvas is `{ bodyTarget: 'empty' }`. A
  shape with no node id keeps its own `bodyTarget: 'unselected-body'` and `bodyKind`. An unselected shape with
  a node id is selected first, as the press target a left press would pick (the entered group, from
  `enteredGroup`, decides which), and the hit becomes `'selected-body'`. A selected shape stays
  `'selected-body'`. The menu opens at `clientX`, `clientY` with `source: 'pointer'`. When no menu opens, the
  selection is put back as it was.
- **Keyboard.** The anchor is `anchorOf(deps)`, by default the center of the selection's visual bounds, else the
  center of the visible canvas; `worldToClient` turns it into the client point. The hit is `'selected-body'` with
  a selection, `'empty'` without one, and names no body at all without a `selection` dep. The menu opens with
  `source: 'keyboard'`, which renderers read as "highlight the first row". No anchor or no client point opens
  nothing.
- **The kind is the selection's.** `bodyKind` is the kind every selected node shares, read through `kindOfNode`;
  a mixed selection names none. Pointer and keyboard agree on it.
- **Without a classifier** (`hitAt` absent), a pointer hit names no body, so only a def whose `when` asks nothing
  could match it.

The action is not registered by `<SceneCanvas>` on its own. It comes in with the `contextMenu` preset (or
`edit`) from `@weasel-js/editing/presets`, or by registering `contextMenuAction` directly.

## Menu definitions

| Type | Shape | Rule |
|---|---|---|
| `MenuDef` | `{ id: string; when?: MenuWhen; menu: PrefGroup }` | A menu as data. Without `when` it opens only by id, from chrome. |
| `MenuWhen` | `{ bodyTarget?: BodyTarget | readonly BodyTarget[]; bodyKind?: string | readonly string[] }` | Every field given must match; an array matches any of its values. An empty `when` matches every hit. |
| `MenuHit` | `{ bodyTarget?: BodyTarget; bodyKind?: string }` | What a request landed on. `BodyTarget` is `'empty'`, `'selected-body'`, or `'unselected-body'`. |
| `OwnedMenuDef` | `{ def: MenuDef; owner: string | null }` | A def with its owner: a tool id, or `null` for ambient. |
| `MergedMenuDef` | `{ id; when?; name; parts: readonly PrefGroup[] }` | One menu made from every live def of an id; each part is one def's schema. |

A def is declared four ways. Each returns or holds a release; a def is live only while declared.

| Way | Owner | Rule |
|---|---|---|
| `Contribution.menus` on an ambient or surface entry ([§5.13](13-contributions.md)) | `null` | Defined while the entry is installed on the canvas. |
| `ToolDef.menus` | The tool's id | Defined while the tool is in the registry, live only while it is the active tool. |
| `useMenus(defs, owner = null)` | `owner` | For the calling component's lifetime. Memoize `defs`: a new array redefines them. Does nothing with no host in scope. |
| `MenuHost.define(def, owner = null)` | `owner` | Returns a release. |

### Picking

| Name | Signature | Rule |
|---|---|---|
| `mergeMenuDefs(defs, activeTool)` | `(readonly OwnedMenuDef[], string | null) => MergedMenuDef[]` | The menus live now: ambient defs, then the active tool's, with defs that share an id merged into one. |
| `mergedMenuSchema(merged)` | `(MergedMenuDef) => PrefGroup` | Every part's children as one schema, to list or edit. One made of several parts carries none of their root conditions. |
| `pickMenu(defs, hit)` | `(readonly MenuDef[], MenuHit) => MenuDef | undefined` | The first def that has a `when` and whose `when` matches `hit`. |

- **Defs that share an id become one menu.** Each contribution's children follow the last, at their own keys,
  with a separator between contributions under a key no contribution authors.
- **A contribution's root conditions hold for its own rows alone.** One whose `showIf` fails takes no other
  contribution's rows with it, and one whose `enableIf` fails disables only its own.
- **A key two contributions both declare throws**, naming both owners, since a row's key is the path its value is
  read and written at.
- **One def object counts once**, however many times it is declared, at the first place it is live. Canvases
  under one provider share a host, so a preset's, an ambient entry's, or a tool's `menus` on each of them is one
  contribution, not one per canvas.
- **The first def of an id supplies the schema's name**; the first that has a `when` supplies the merged def's.
  So a tool's `when` makes an ambient, id-only menu open on that hit while the tool is active.
- **Order is first match.** Ambient defs come before the active tool's, so an ambient def and a tool def with
  different ids and overlapping `when`s resolve to the ambient one.

## Resolving: a schema drawn as rows

| Name | Signature | Returns |
|---|---|---|
| `resolveSchemaMenu(schema, src, at?, params?)` | `(PrefGroup, MenuSources, Point, Record<string, unknown>) => MenuEntry[]` | `schema` drawn as menu entries. `at` is the world point the menu opened at; `params` go to every action, under its own. |
| `resolveMenu(def, src, at?, params?)` | `(MenuDef | MergedMenuDef, MenuSources, Point, Record<string, unknown>) => MenuEntry[]` | `resolveSchemaMenu(def.menu, ...)`, or each part of a merged menu under its own root conditions. |

Each node of the schema becomes rows by its kind:

| Node | Rows |
|---|---|
| `action` leaf | An item from the registry, one per variant for a parametric action (keys `<key>/<variant>`). `action` may name `id:variant` to pick one. The label is the leaf's `label`, else its `name`, else the action's; the leaf's `access`, `shortcut`, `icon`, `grade`, and `activeIf` win over the action's own, except that the row of each variant keeps its own label, icon, and shortcut. An action carrying `settings` is a submenu of its settings form. |
| `action` leaf with only `run` | A disabled row with a development warning: a menu holds no code, so it can be saved as data. Nothing at all without a label. |
| `actions` leaf | One item per action in the registry group `group`, in registry order, except that the keys `order` names lead. |
| `boolean` | A checked item that toggles the value. |
| `enum` | Radio rows between separators; a readout is one disabled `Name: Value` row. |
| `number` | A number row edited in place, in the units the leaf shows. |
| `color` | A color row, read-only when it is a readout or nothing writes it. |
| `string` | A text row edited in place; a readout, or one nothing writes, is a disabled `Name: value` row. |
| `object`, `list`, `map`, `union`, `field` | A submenu each: an object's fields; a list's entries, an add row, and a "Remove" submenu; a map's entries, a text row adding a key, and a "Remove" submenu; a union's variants as radio rows, then the held variant's fields; a field reference's candidate leaves as radio rows. |
| `paint` | A color row while it is solid or none; any other kind is a disabled `Name: kind` row. |
| `separator`, `label` | A separator; a disabled item. |
| `alias` | Its target's rows, under the target's own conditions and those of the groups it sits in. Read in `src.over`, else the menu's own schema. |
| An app-defined leaf | `src.customRows(leaf, at)`; left out without it or without `values`. |
| A group `as` `'menu'`, `'page'`, `'tab'`, or `'panel'` | A submenu, left out when empty. |
| Any other group, or a section | Its rows inline between separators. A section's key names its rows but adds nothing to their paths. |

Leading, trailing, and doubled separators are dropped. A row disabled by a leaf's conditions takes the leaf's
`disabledReason`, as does every disabled row in its submenus that gives none of its own.

### What an item does

- **`run` calls `src.trigger(id, params)`**, with `params` built from the menu's `params`, then the item's own,
  then `world: at` when the menu has a point.
- **Disabled** when `src.eligible(action)` is false, or when the action's `enabled` refuses at `at` with those
  params. The refusal's reason becomes the row's `disabledReason`.
- **Checked** by the leaf's `activeIf` where the menu reads values, else by the action's own active state.
- **The shortcut shown** is the leaf's `shortcut`, else the action's first.
- **A settings submenu** reads the action's settings when the menu resolves, and each change runs the action with
  the params it makes, reading the settings again afterward. An ongoing action is opened through `src.begin` and
  committed at once, one run and one undo step; without `begin` the change goes to `trigger`.
- **A row naming both an action and a variant** (`a:b` where `a:b` is an action id and also a variant of `a`)
  resolves to the action, with a one-time warning.

### `MenuSources`

| Field | Type | Rule |
|---|---|---|
| `actions()` | `() => readonly Action[]` | The registered actions. |
| `depsFor(action)` | `(Action) => ActionDeps | undefined` | Each action's deps. |
| `eligible?(action)` | `(Action) => boolean` | Whether its `eligible` rule lets it run now. Absent, every action may. |
| `trigger(id, params?)` | `(string, Record<string, unknown>) => boolean` | Runs an action. |
| `begin?(id, params?)` | `(string, Record<string, unknown>) => UiOngoingControl | null` | Opens an ongoing action, for a settings change. |
| `values?(path)` | `(string) => unknown` | The value at a leaf's dotted path. Without it, every value row is left out and `showIf`, `enableIf`, and `activeIf` are not checked (every condition holds). |
| `onChange?(path, value)` | `(string, unknown) => void` | Writes one. Booleans, enums, and numbers are left out without both this and `values`; colors and strings show read-only. |
| `valuesChanged?()` | `() => void` | Told after a change in an action's settings submenu, which runs the action rather than `onChange`. A menu host redraws its open menu after either. |
| `over?` | `PrefGroup | PrefSection` | The schema an `alias` leaf's `of` is read in. Default: the menu's own. |
| `customRows?(leaf, at)` | `(PrefLeaf, MenuCustomAt) => readonly MenuEntry[]` | Rows for an app-defined leaf. |

`MenuCustomAt` is `MenuAccess` (`values(path)`, `onChange?(path, value)`) plus `key`, `path`, and `disabled`.
Inside an object or a list entry, `values` and `onChange` read and write where the leaf sits. A dotted path
escapes a `.` or `\` in a map key with `\`.

- **A context menu has no values of its own.** The host an `<ActionsProvider>` builds gives `actions`, `depsFor`,
  `eligible`, `trigger`, and `begin`, and no `values`. So a menu opened through it draws action rows, labels,
  separators, groups, and settings submenus; a value leaf at its top level is left out. Value rows appear inside an
  action's settings submenu, which reads and writes the action's settings.

## The menu host

`MenuHost` holds the declared menus and the one open menu.

| Member | Signature | Rule |
|---|---|---|
| `define(def, owner?)` | `(MenuDef, string | null) => () => void` | Declares a menu; `owner` is a tool id, or `null` (the default) for always. Returns a release. |
| `open(req)` | `(MenuOpenRequest) => boolean` | Picks, resolves, and shows. `false`, and any open menu closed, when no def matched or the def resolved to no rows. |
| `has(req)` | `(MenuOpenRequest) => boolean` | Whether `open(req)` would show anything. Changes no state and notifies no one. |
| `close()` | `() => void` | Closes the open menu; notifies only if one was open. |
| `current()` | `() => OpenMenu | null` | The menu on screen. |
| `subscribe(fn)` | `(() => void) => () => void` | Hears every open, close, and redraw. |

| `MenuOpenRequest` field | Type | Rule |
|---|---|---|
| `menu?` | `string` | Opens the def with this id (chrome). Wins over `hit`. |
| `hit?` | `MenuHit` | Picks by `when` (the canvas). With neither, nothing opens. |
| `client` | `Point` | Viewport point the menu is placed at, unless `under` is set. |
| `under?` | `MenuRect` | Viewport rect of the button the menu hangs from: placed below it, or above when below does not fit. |
| `side?` | `MenuSide` | With `under`: the side it opens on when it fits there, flipping when it does not. Default below. |
| `world?` | `Point` | Passed to `enabled` and to every item. |
| `params?` | `Record<string, unknown>` | Passed to every item. |
| `source?` | `'pointer' | 'keyboard'` | Default `'pointer'`. |

`OpenMenu` is `{ seq, entries, client, under?, side?, world?, source }`. `seq` changes on every `open`, so a
renderer remounts for a new menu and hands new entries to the same one on a redraw.

- **The open menu follows its definitions.** When a def with the open menu's id is defined or released, the menu
  resolves again with the same request and redraws under the same `seq`. A menu opened from a hit whose def no
  longer answers that hit, or that resolves to nothing, closes.
- **A request is resolved once.** Rows' enabled and checked states are read at `open` and on a redraw, not live.

| Name | Signature | Rule |
|---|---|---|
| `createMenuHost(src)` | `(MenuSources & { activeTool(): string | null }) => MenuHost` | A host over `src`. `activeTool` names the tool whose defs are live. |
| `useMenuHost()` | `() => MenuHost | null` | The host in scope. Null outside every `<ActionsProvider>` and canvas. |

### Hosts and scopes

- **One host per tree.** Each `<ActionsProvider>` makes a host, on first ask, whose sources are its registry, its
  scope's deps and eligibility, and its active tool. An input scope ([§5.10](10-input-scopes.md)) below it gets a
  *view* of that host: the same declared menus and the same open menu, with rows that resolve and run against
  that scope, as its registry's `trigger` does. A scope under a host of another tree keeps that host.
- **So one renderer serves every canvas.** A `ContextMenuHost` at the root draws a menu opened from any scope
  below it, and an item runs in the scope that opened it.
- **The `menuHost` dep** (`DepSchema.menuHost`) is the host in scope at the canvas, sourced by `<SceneCanvas>`
  from `useMenuHost()`. Actions read it as `deps.menuHost`.

## Drawing in the DOM { .react }

| Name | Signature | Rule |
|---|---|---|
| `ContextMenuHost` | A component with no props. | Draws the menu the host in scope has open, in a portal (the overlay portal host, else `document.body`). Mount one per app. |
| `useContextMenu(menu, opts?)` | `(string, { params? }) => { ref, onContextMenu }` | Attach `ref` to the trigger or an ancestor in its window and use the returned handler on the trigger. The handler opens the def with id `menu` at the pointer, with `params` passed to every item. Memoize `params`: the handler changes identity with it. |

- **Remounts per menu.** The panels are keyed by `seq`; a redraw of the same menu hands the controller its new
  entries, so the highlight and any field being typed in carry over.
- **Keyboard menus highlight their first row.** `source: 'keyboard'` opens with the first row highlighted.
- **Dismissal.** A press or wheel outside every panel, the window losing focus, and a resize close the menu. A
  field inside the menu that keeps focus through the close is blurred, so it commits what was typed.
- **Focus goes back.** What had focus when a menu opened from none gets it back when the last menu closes, or
  when the host goes with one open, unless focus moved to something outside the menu meanwhile.
- **`useContextMenu` opens nothing** for an event whose default is already prevented (an element inside handled
  it) or with no host, and calls `preventDefault` only when a menu opened. It reads a menu raised by Shift+F10 or
  the ContextMenu key as `'keyboard'`. Selecting what was clicked stays the caller's job.

The kit's menu buttons, bar menus, and tool-rail stacks open a menu the same way without a host: they place it
under the button (`under`, `side`) and draw it with the same panels.

## Drawing on the canvas

| Name | Signature | Rule |
|---|---|---|
| `attachMenuHost(hud, host, options?)` | `(Hud, MenuHost, AttachMenuHostOptions) => () => void` | Draws `host`'s open menu as a widget on `hud`, focused while open. Returns a detach. |
| `createMenuWidget(opts)` | `(MenuWidgetOptions) => MenuWidget` | The widget for one open menu. `MenuWidget.setEntries(entries)` redraws it, keeping its highlight, open submenus, and edit on the rows with the same `key`. |

`AttachMenuHostOptions`, all optional:

| Option | Type | Default |
|---|---|---|
| `toCanvas` | `(client: Point) => Point` | `hud.toCanvas`: viewport to canvas CSS pixels, for `client` and `under`. |
| `canvasSize` | `() => { width, height }` | `hud.canvasSize`. |
| `measure` | `(text, fontSize, fontFamily, weight?) => number` | The registered face's own advances (`textWidth`). |
| `icons` | `MenuIcons` | None: no row draws an icon. |
| `palette` | `readonly string[]` | `DEFAULT_MENU_PALETTE`: the swatches a color row's picker offers. |
| `repeat` | `StepRepeatOptions` | The `@weasel-js/ui-input` defaults a number field's steppers hold with. |
| `locale` | `string` | The browser's language, else `en-US`. |

- **Dismissal is heard on the canvas's window.** A press outside the widget, a wheel outside it, focus leaving it,
  the window losing focus, and a resize each close the menu through the host.
- **A menu that cannot take focus does not open.** If `hud.focus` refuses the widget, it is removed and the host
  closed, since it could never be dismissed.
- **Focus goes back** to the widget that held it when the menu opened, unless another widget took focus
  meanwhile; the detach does the same.
- **The open menu claims the canvas.** The widget claims `pointer`, `doubleClick`, `contextMenu`, `longPress`, and
  `wheel`, and every key while it is open, so no canvas binding fires under it.
- **Read afresh.** Removing a widget can run user code (a text row commits its draft) that changes the host
  again, so each step reads the host anew rather than acting on what it held.

## The editor's menus

`EDITOR_CONTEXT_MENUS`, which `<EditorShell>` installs on every canvas in it through the ambient entry
`EDITOR_CONTEXT_MENUS_CONTRIBUTION` (id `editor.contextMenus`, `eligibility: { always: true }`):

| Id | `when` | Rows, by section |
|---|---|---|
| `editor.selection` | `{ bodyTarget: 'selected-body' }` | `clipboard.cut`, `clipboard.copy`, `clipboard.paste`, `duplicate`, `delete`; `group`, `ungroup`; `reorder.forward`, `reorder.backward`. |
| `editor.canvas` | `{ bodyTarget: 'empty' }` | `clipboard.paste`, `selectAll`; `undo`, `redo`. |

An app adds to one by contributing a `MenuDef` with the same id to the canvas's `ambient`; its sections follow the
editor's. `<EditorShell contextMenus={false}>` installs neither, for an app supplying its own. The shell also
mounts a `ContextMenuHost`.

## Read from

`packages/routing/src/menus/types.ts`, `menuHost.ts`, `MenuHostContext.tsx`, `resolveMenu.ts`, `pickMenu.ts`,
`paths.ts`, `separators.ts`, `compoundRows.ts`, and `valueRows.ts`; `packages/routing/src/index.ts` and
`react.ts`; `packages/routing/src/interactions/actions/ActionsProvider.tsx` and `inputScope.tsx`;
`packages/routing/src/interactions/dispatcher/channels/contextMenu.ts`; `packages/gestures/src/ui/nativeMenus.ts`;
`packages/routing/src/interactions/dispatcher/contract/gestureDispatcherOptions.ts`, `inputFacts.ts`, and
`invocationCtx.ts`; `packages/routing/src/contributions/types.ts`; `packages/routing/src/tools/routeTypes.ts` and
`defineTool.ts`; `packages/gestures/src/ui/spec.ts`, `inputEvent.ts`, `match.ts`, and `platform.ts`;
`packages/gestures/src/recognizer/pointerRecognizer.ts` and `pressFacts.ts`;
`packages/core/src/interactions/actions/defaults/contextMenu.ts`; `packages/core/src/canvas/deps/surface.ts`;
`packages/core/src/canvas/SceneCanvas/SceneCanvas/useContributionRoles.ts`; `packages/core/src/barrel/routing.ts`;
`packages/editing/src/presets/edit.ts` and `presets.ts`; `packages/prefs-kernel/src/action.ts`;
`packages/ui/src/components/Menu/ContextMenuHost.tsx`, `useMenuTrigger.tsx`, `useContextMenu.ts`,
`useMenuPortal.tsx`, `useDismiss.ts`, `menuUnder.ts`, and `index.ts`; `packages/hud/src/menu/attachMenuHost.ts`
and `menuWidget.ts`; `packages/hud/src/index.ts`; `packages/editor/src/contextMenus.ts` and `EditorShell.tsx`
(2026-12-12).

Not yet covered here, and still to be read from the source: the DOM menu's panels and rows in detail
(`packages/ui/src/components/Menu/MenuPanel.tsx`, `MenuRow.tsx`, `MenuValue.tsx`), the HUD menu's text editing,
color picker, and held number chips (`packages/hud/src/menu/textEdit.ts`, `colorPicker.ts`, `chipRepeat.ts`), and
how a list's and a map's rows are bounded and labeled (`packages/routing/src/menus/compoundRows.ts`).
