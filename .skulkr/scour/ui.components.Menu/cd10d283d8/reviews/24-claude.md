## Clicking a color row whose picker is open closes and immediately reopens the picker
- where: packages/ui/src/components/Menu/MenuPanel.tsx:52 (activate)
- scenario: click a color row, so the picker opens and its dialog takes focus (React Aria's `useDialog` focuses it on mount). Click the row again with a real pointer. The mousedown moves focus from the dialog to the panel (`tabIndex={-1}`), and `usePopover` runs with `shouldCloseOnBlur: true`, so it calls `onOpenChange(false)` → `onPicked` → `setPicking(null)`. The click then runs `activate`, whose toggle sees `was === null` and sets `picking` back to the row. The picker cannot be closed by pressing its row, though the toggle is there to do that. The existing test uses a bare `fireEvent.click`, which moves no focus.
- evidence: read (also node_modules/react-aria `useOverlay` `onBlurWithin`: a non-null `relatedTarget` outside the scope closes)
- severity: medium
- fix: packages/ui/src/components/Menu/MenuColorValue.tsx, packages/ui/src/components/Menu/MenuPanel.tsx
- size: function
- cause: blur-close and click-toggle both act on one press
- confidence: likely

## A color pick not yet committed is lost when its picker is closed by the menu moving on
- where: packages/ui/src/components/Menu/MenuColorValue.tsx:44 (MenuColorValue)
- scenario: open a color row's picker, choose a color in the native color dialog (the chip has seen `input` but not `change` or blur), then let the pointer cross another menu row, or have the app close or replace the menu. `picking` clears, or the panels unmount, and `ColorField` unmounts mid-pick. An unmounted `ColorChip` cancels its pick, and `MenuColorValue` wires only `onChange` and registers no `useMenuDraft`, so the color is dropped. A number or text row in the same state commits what was typed (`useMenuDraft`).
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/MenuColorValue.tsx
- size: function
- cause: color rows register no draft to flush on removal
- confidence: likely

## Moving the pointer diagonally from a color row to its picker closes the picker
- where: packages/ui/src/components/Menu/MenuPanel.tsx:68 (MenuPanel, "The picker goes once the menu moves on")
- scenario: a menu with a color row and other rows below it, the picker open beside the row (`placement="end top"`, so it extends down past the row). The pointer heads down and sideways from the row to a lower control in the picker, such as the opacity slider, and crosses the next row. That row's `pointermove` highlights it, `highlightKey !== picking`, and the picker closes before the pointer reaches it. A submenu in the same place is held open by the controller's diagonal allowance; the picker is never given to it (`setPanel` hears only panels), so the two kinds of child behave differently.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/MenuPanel.tsx, packages/ui/src/components/Menu/MenuColorValue.tsx, packages/menu/src/hover.ts
- size: design
- cause: diagonal allowance not applied to the picker
- confidence: likely

## A menu near the right edge that grows stays squeezed and truncated instead of moving left
- where: packages/ui/src/components/Menu/usePanelPlacement.ts:91 (placePanel)
- scenario: the panel is `position: fixed` with `left` set and `width: auto`, so the browser shrinks it to fit the space from that `left` to the viewport's right edge. `placePanel` measures `offsetWidth` with the previous `left` still applied. In a 1200px viewport, a menu opened at x = 1000 and 180px wide is redrawn with rows needing 300px (a longer label, or a value field that grew). It measures 200px, `placeMenu` finds 1000 + 200 fits, and it stays at 1000 with its labels cut by an ellipsis, though flipping or shifting left would show them whole. The same happens on first placement where the portal host's static position is already near the right edge, as in a themed right-hand sidebar. The existing "widens" test stubs `offsetWidth`, so it cannot see this.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/usePanelPlacement.ts, packages/ui/src/components/Menu/Menu.module.css
- size: line
- cause: natural width measured under the old `left`; no `width: max-content`
- confidence: likely

## A row's composite icon (`{ name, mark }`) is silently not drawn in a DOM menu
- where: packages/ui/src/components/Menu/MenuRow.tsx:103 (MenuRow)
- scenario: an action or menu leaf with `icon: { name: 'ui:layer', mark: 'ui:plus' }`, which `IconSpec` allows and routing's `resolveMenu` passes through to the entry. `MenuRow` keeps the icon only when `typeof e.icon === 'string'`, so the row draws no glyph. `resolveIcon` accepts the composite, and the HUD's menu draws the same entry's glyph through `toIconSpec(e.icon)`.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/MenuRow.tsx
- size: line
- cause: string-only guard ahead of a resolver that takes the whole spec
- confidence: sure

## Row tooltips never open for a menu drawn in a shadow root or another document
- where: packages/ui/src/components/Menu/MenuPanel.tsx:128 (MenuPanel, `<RowTip rowId=…>`)
- scenario: a menu portaled into a shadow tree, a popout or an iframe, which the rest of the module supports through `byIdNear`. Rest on a disabled row with a `disabledReason`, or on a row with a `description`. `MenuPanel` hands `RowTip` only the row's id, and `RowTip` looks it up with the ambient `document.getElementById`, which finds nothing there, so no tooltip shows. `RowTip` takes an `el` for this, which `MenuPanel` does not pass.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/MenuPanel.tsx, packages/ui/src/components/Tree/RowTip.tsx
- size: line
- cause: id looked up in the ambient document
- confidence: sure

## A context menu raised in an iframe or popout and drawn by a host in another window opens at the wrong place
- where: packages/ui/src/components/Menu/useContextMenu.ts:32 (onContextMenu)
- scenario: the trigger is portaled into an iframe at (300, 200) of the page and `ContextMenuHost` is in the parent, an arrangement the hook supports (it watches keys on the trigger's own window, and a test covers it). A right-click at (10, 10) in the iframe sends `client: { x: 10, y: 10 }`, and `usePanelPlacement` places the panel at (10, 10) of the parent viewport, not (310, 210). Button menus map the trigger's rect with `rectBetweenViews`; a context menu's point is never mapped, and `OpenMenu` does not say which window it belongs to.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/useContextMenu.ts, packages/ui/src/components/Menu/usePanelPlacement.ts, packages/routing/src/menus/menuHost.ts
- size: design
- cause: client point used in another window's coordinates
- confidence: sure

## The menu loses the keyboard when the field being edited becomes disabled
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:192 (Panels, the focus layout effect)
- scenario: focus is in a number or text row's field, and a redraw of the open menu brings that row back `disabled` (an `enableIf` that turned false, or a write that locks the row). The `<input>` becomes natively disabled and the browser drops its focus to the body with no blur event. When the layout effect runs, `activeElement` is still the input, so `focusIsNowhere` is false and nothing refocuses the panel. On any later render `ownedFocus` is false, so it never recovers: the menu stays open while arrows, Enter and Escape go to the page. A redraw that removes the row does recover.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/ContextMenuHost.tsx
- size: function
- cause: focus recovery handles a removed field, not a disabled one
- confidence: likely

## A text row disabled mid-edit keeps showing the uncommitted text, and can write it later
- where: packages/ui/src/components/Menu/MenuValue.tsx:57 (MenuTextValue)
- scenario: type "abc" into a text row holding "x", then a redraw disables the row. No blur arrives, so `draft` stays "abc", and the disabled row shows a value the document does not hold. If a later redraw enables the row and the menu closes, `useMenuDraft` commits "abc". A number row's `UnitField` drops its draft when it comes to refuse input.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/MenuValue.tsx
- size: line
- cause: draft not dropped when the row becomes disabled
- confidence: likely

## A menu opened near the right edge of a page with a classic scrollbar is drawn partly under it
- where: packages/ui/src/components/Menu/usePanelPlacement.ts:23 (usePanelPlacement)
- scenario: Windows or Linux, with a page that scrolls vertically. `bounds` is `innerWidth × innerHeight`, which includes the scrollbars, so a menu whose right edge falls between `clientWidth` and `innerWidth` counts as fitting, and one shifted to the edge ends at `innerWidth`. Up to about 15px of the panel, its caret or shortcut column included, sits under the scrollbar. The same holds at the bottom with a horizontal scrollbar.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/usePanelPlacement.ts
- size: line
- cause: viewport bounds include the scrollbars
- confidence: likely

## A link row's navigation is dropped when its own action flushes React synchronously
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:108 (OpenPanels, `navigate`)
- scenario: a `MenuButton` item with an `href` whose `onAction` calls `flushSync`. The controller closes the menu first (`onClose` queues the state change), then runs the entry. The `flushSync` inside commits the queued close, the root panel unmounts and `rootPanel.current` becomes null. `withLinks` then calls `navigate(href)`, which finds no panel and returns silently, so the page never changes. The window to navigate should be captured before the row runs.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/ContextMenuHost.tsx
- size: function
- cause: window read from a ref cleared by the close
- confidence: sure

## Holding Enter to open a menu runs its first item
- where: packages/ui/src/components/Menu/MenuPanel.tsx:187 (panelKey)
- scenario: focus a `MenuButton` and hold Enter past the key-repeat delay. The first keydown clicks the button, the menu opens with its first row highlighted and the panel takes focus. The next repeated keydown lands on the panel, and `panelKey` passes it to `c.key('Enter')` without looking at `e.repeat`, so the first item runs. A held Enter on a `keepOpen` check row toggles it over and over the same way.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/MenuPanel.tsx
- size: line
- cause: auto-repeat treated as a fresh activation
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

<!-- done: 12 findings, files read: 19 -->
