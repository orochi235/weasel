# Findings: ui.components.Menu

## A row whose icon is a `{ name, mark }` spec draws no icon in the DOM menu
- where: packages/ui/src/components/Menu/MenuRow.tsx:105 (MenuRow)
- scenario: an action, prefs leaf or tool-rail member declares `icon: { name: 'ui:layer', mark: 'ui:markAdd' }`. `IconSpec` is `IconRef | IconComposite`, and `Action.icon`, `ToolRailButton.icon` and `resolveMenu` all carry it through to the entry. `MenuRow` passes the icon to `resolveIcon` only when `typeof e.icon === 'string'`, so the icon column is empty. It should draw the glyph with its mark: `resolveIcon` takes `unknown` and handles composites, and the HUD menu draws the same entry through `toIconSpec(e.icon)` (packages/hud/src/menu/panelCommands.ts:206).
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/MenuRow.tsx
- size: line
- cause: string-only guard ahead of a resolver that takes any spec
- confidence: sure

## A color row holding no color opens its picker as black, and its opacity slider writes that black
- where: packages/ui/src/components/Menu/MenuColorValue.tsx:45 (MenuColorValue)
- scenario: a color entry with `value: undefined`, `alpha: true` and a `set` (the row shows a dash). Open its picker and move the opacity slider: `ColorField` gets `value={undefined}` without `unset`, so it reads the value as `#000000` and leaves the slider live, and `setColor(e, '#00000080')` runs. The row now holds translucent black nobody picked. The chip also shows solid black instead of the no-color look. `ColorField`'s `unset` prop exists for this ("so an opacity edit cannot write the placeholder back as a color"); the menu should pass `unset={value === undefined}`.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/MenuColorValue.tsx
- size: line
- cause: `unset` not passed to ColorField
- confidence: sure

## A submenu row's description tooltip opens on top of its own open submenu and stays there
- where: packages/ui/src/components/Menu/MenuPanel.tsx:129 (MenuPanel, the `RowTip`)
- scenario: a submenu entry with a `description`. Hover the row: the submenu opens to its right after 200 ms (`SUBMENU_OPEN_MS`), and at 300 ms (`REST_MS`) `RowTip` opens a tooltip with placement `right` on the same row. It has the same z-index as the panels and is mounted later, so it covers the submenu's first rows. While the pointer or keyboard is in the submenu, the parent level's highlight stays on that row, so the tooltip never closes. A press on it is outside every panel and part, so `useDismiss` closes the whole menu. The tip should be withheld while `childOpen`.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/MenuPanel.tsx
- size: line
- cause: the row tip ignores the open child panel
- confidence: likely

## Row tooltips never open for a menu drawn in a shadow root or a popout document
- where: packages/ui/src/components/Menu/MenuPanel.tsx:129 (MenuPanel, the `RowTip`)
- scenario: the menu portals into a shadow root or a popout window, which the rest of this folder supports through `byIdNear`, `viewOf` and `rootOf`. The panel gives `RowTip` only a `rowId`, and `RowTip` looks it up with the ambient `document.getElementById(rowId)`, which finds nothing there. Resting on a disabled row or a described row shows no tooltip, though the same menu in the main document shows one. The panel should pass the row element (`el`), found with `byIdNear(ref.current, …)`.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/MenuPanel.tsx, packages/ui/src/components/Tree/RowTip.tsx
- size: function
- cause: ambient document lookup
- confidence: sure

## Pressing a color row again with the mouse reopens its picker instead of closing it
- where: packages/ui/src/components/Menu/MenuPanel.tsx:49 (MenuPanel `activate`), with packages/ui/src/components/Menu/MenuColorValue.tsx:36
- scenario: click a color row; its picker opens and the dialog takes focus. Click the row again to close it. The mousedown moves focus from the picker to the panel (`tabIndex={-1}`), and React Aria's popover closes on that blur (`shouldCloseOnBlur`, `relatedTarget` outside its focus scope), calling `onOpenChange(false)` → `onPicked` → `setPicking(null)`. The click that follows then runs `activate`, which toggles from `null` back to the row's key, so the picker reopens. It should close, as `MenuPicker.test.tsx` ("closes a color row's picker when its row is pressed again") intends; that test fires a bare `click`, with no focus move, so it misses this.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/MenuPanel.tsx, packages/ui/src/components/Menu/MenuColorValue.tsx
- size: function
- cause: blur-close and click-toggle both answer one press
- confidence: likely

## A panel at the right edge cannot grow when a redraw brings a wider row, so its labels are cut
- where: packages/ui/src/components/Menu/Menu.module.css:3 (`.panel`), measured in packages/ui/src/components/Menu/usePanelPlacement.ts:87 (placePanel)
- scenario: a menu from a button at the right end of a toolbar is right-aligned, so its panel ends a few px from the viewport's edge. While it is open, a redraw gives a row a longer label or shortcut (a `keepOpen` row relabeling itself, a value row's new hex). `.panel` is `position: fixed` with `width: auto` and an inline `left`, so its shrink-to-fit width is capped at the containing block's width less `left`. The row grid's tracks have a minimum of 0, so the panel stays at about its old width and the label ends in an ellipsis. `placePanel` reads that capped `offsetWidth` as the menu's size, so it never moves left to make room, though the room is there. Opened afresh with the same entries, the menu is drawn whole. The panel's width should not depend on where it was last placed (`width: max-content` under the existing `max-width`).
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/Menu.module.css
- size: line
- cause: shrink-to-fit width depends on the `left` the placement wrote
- confidence: likely

## Placement counts the page's scrollbar as room, so a menu near the right edge is squeezed or runs under it
- where: packages/ui/src/components/Menu/usePanelPlacement.ts:21 (usePanelPlacement, `bounds`)
- scenario: a page that scrolls with a classic 15 px scrollbar (Windows, Linux, or macOS set to always show). Right-click where the menu's natural right edge falls between `documentElement.clientWidth` and `innerWidth`. `bounds` uses `view.innerWidth`, so the menu counts as fitting and does not flip. The fixed panel's containing block excludes the scrollbar, so shrink-to-fit narrows it by up to 15 px and labels are cut; a panel already at its minimum width runs under the scrollbar instead. A horizontal scrollbar does the same to the bottom row through `innerHeight`. The bounds should be the root's `clientWidth` and `clientHeight`, as `overlays/overlayFrame.ts` uses.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/usePanelPlacement.ts
- size: line
- cause: innerWidth/innerHeight include scrollbars
- confidence: likely

## In a right-to-left menu a shortcut's text is reordered, and a bracket key reads as the other bracket
- where: packages/ui/src/components/Menu/Menu.module.css:89 (`.shortcut`), drawn at packages/ui/src/components/Menu/MenuRow.tsx:100
- scenario: a menu with `dir="rtl"` and the ordinary shortcuts `⌘]` (Bring forward) and `⌘[` (Send backward). The span holds plain text with no direction of its own, so its neutral characters take the RTL paragraph's direction and brackets are mirrored: `⌘]` is drawn as `[⌘`, `Ctrl+]` as `[+Ctrl`, and `⌘⇧Z` as `Z⇧⌘`. The key drawn for Bring forward looks like the one for Send backward. The span needs a left-to-right isolate or `unicode-bidi: plaintext`, as `Keycaps.module.css` sets for its text.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/Menu.module.css
- size: line
- cause: no bidi isolation on key text
- confidence: likely

## In a right-to-left menu a color row's hex can be drawn with its `#` at the wrong end
- where: packages/ui/src/components/Menu/MenuColorValue.tsx:31 (MenuColorValue)
- scenario: a menu with `dir="rtl"` and a color row holding `#ff0000`. The value is bare text in an RTL span. A `#` followed by a letter is a neutral, so it takes the paragraph's direction and the row reads `ff0000#`; `#336699`, whose `#` sits beside a digit, reads correctly in the same menu. The value should be isolated left to right.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/MenuColorValue.tsx, packages/ui/src/components/Menu/Menu.module.css
- size: line
- cause: no bidi isolation on the hex text
- confidence: likely

## A link row does not navigate when its own `run` flushes React synchronously
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:100 (OpenPanels `navigate`)
- scenario: `<MenuButton items={[{ value: 'docs', label: 'Docs', href: '/docs' }]} onAction={…}>` where `onAction` calls `flushSync`. Choosing the row closes the menu first (`finish()` before `e.run()`), then `withLinks` runs the row's `run` and after it `navigate(href)`. The flush commits the close, the panel unmounts, and its ref sets `rootPanel.current` to null, so `navigate` hits `if (rootPanel.current)` and returns. The click's default was already prevented, so the link goes nowhere, silently. The window and document to navigate should be captured while the panel is mounted.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/ContextMenuHost.tsx
- size: function
- cause: reads the panel ref after the menu has closed
- confidence: sure

## A context menu raised in another window or iframe opens at that window's coordinates in the host's window
- where: packages/ui/src/components/Menu/useContextMenu.ts:28 (useContextMenu `onContextMenu`)
- scenario: one `<ContextMenuHost>` in the main page, as its doc asks ("Mount one per app"), and an element with `useContextMenu` portaled into a popout or iframe under the same `<ActionsProvider>`. The hook supports the element's own window for its key watch (`watchMenuKeys(viewOf(el))`), but passes bare `clientX`/`clientY` to `host.open`, with nothing saying which viewport they belong to. `usePanelPlacement` maps coordinates between views only for a menu with a `trigger` (`rectBetweenViews`), so `open.client` is read in the host's viewport, and the menu lands away from the pointer by the frame's offset. `useReturnFocus` likewise reads the focused element from the host's document, so focus does not return to the popout's element. The open request needs to carry the opener's element or view.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/useContextMenu.ts, packages/ui/src/components/Menu/usePanelPlacement.ts, packages/ui/src/components/Menu/ContextMenuHost.tsx, packages/routing/src/menus/menuHost.ts
- size: design
- cause: client point carried without its viewport
- confidence: likely

## Files read

packages/ui/src/components/Menu/AccessLabel.tsx
packages/ui/src/components/Menu/ContextMenuHost.stories.module.css
packages/ui/src/components/Menu/ContextMenuHost.stories.tsx
packages/ui/src/components/Menu/ContextMenuHost.tsx
packages/ui/src/components/Menu/Menu.module.css
packages/ui/src/components/Menu/MenuColorValue.tsx
packages/ui/src/components/Menu/MenuPanel.tsx
packages/ui/src/components/Menu/MenuRow.tsx
packages/ui/src/components/Menu/MenuValue.tsx
packages/ui/src/components/Menu/index.ts
packages/ui/src/components/Menu/menuDom.ts
packages/ui/src/components/Menu/menuParts.ts
packages/ui/src/components/Menu/menuUnder.ts
packages/ui/src/components/Menu/observeMenuInput.ts
packages/ui/src/components/Menu/useContextMenu.ts
packages/ui/src/components/Menu/useDismiss.ts
packages/ui/src/components/Menu/useMenuPortal.tsx
packages/ui/src/components/Menu/useMenuTrigger.tsx
packages/ui/src/components/Menu/usePanelPlacement.ts

<!-- done: 11 findings, files read: 19 -->
