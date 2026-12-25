## A color row with no value opens its picker on black, not unset
- where: packages/ui/src/components/Menu/MenuColorValue.tsx:44 (MenuColorValue)
- scenario: `{ kind: 'color', value: undefined, alpha: true, set }`. The row shows a dash, but the picker's `ColorField` gets `value={undefined}` without `unset`, which it reads as a real `#000000`. The opacity slider is live, so moving it writes `#000000xx`, a color nobody picked; and picking black is taken for "closed on the color it began from", so nothing is written. It should pass `unset` (and so lock the slider and accept black) while the row holds no color.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/MenuColorValue.tsx
- size: line
- cause: `unset` not passed for an undefined value
- confidence: sure

## Pressing a color row again closes its picker and reopens it at once
- where: packages/ui/src/components/Menu/MenuPanel.tsx:45 (activate)
- scenario: open a color row's picker; its dialog takes focus. Press the same row with a real mouse: mousedown moves focus to the panel (`tabIndex=-1`), React Aria's `useOverlay` (`shouldCloseOnBlur: true`, always set by `usePopover`) calls `onClose` → `onPicked` → `picking = null`; the click that follows then runs `setPicking(was => was === key ? null : key)` with `was === null` and opens it again. The row's toggle can never close the picker. The existing test uses a bare `fireEvent.click`, which moves no focus.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/MenuPanel.tsx, packages/ui/src/components/Menu/MenuColorValue.tsx
- size: function
- cause: blur-close and click-toggle both act on one press
- confidence: likely

## A color pick under way is dropped when the picker or menu goes without a blur
- where: packages/ui/src/components/Menu/MenuColorValue.tsx:44 (MenuColorValue)
- scenario: pick a color in the row's native color input, then move the pointer over another menu row before the native picker has closed or the input has blurred (or the app closes the menu, or a redraw removes the row). `picking` is cleared, the `ColorField` unmounts, and an unmount cancels its pick, so the color is never written. Number and text rows register with `useMenuDraft` precisely so that a removed field's edit is committed; the color row does not.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/MenuColorValue.tsx, packages/ui/src/components/ColorField/ColorField.tsx
- size: function
- cause: color row has no menu draft
- confidence: likely

## A menu near the right edge stays too narrow when its rows widen, cutting labels off
- where: packages/ui/src/components/Menu/Menu.module.css:3 (.panel), with packages/ui/src/components/Menu/usePanelPlacement.ts:92 (placePanel)
- scenario: `.panel` is `position: fixed` with no width, so once `left` is written its width is shrink-to-fit against the room to its right. A 180px menu opened at x=800 in a 1000px window is redrawn (`setEntries`, or a value growing) with rows needing 300px: the browser caps it at 200px, `offsetWidth` reads 200, `placeMenu` finds that it fits at 800, and it stays there with its labels and shortcuts ellipsized although there is ample room to the left. The first measurement has the same trouble when the portal container's static position is near the right edge. The size measured should be the natural one (`width: max-content` under the max-width).
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/Menu.module.css
- size: line
- cause: measured width depends on the position last written
- confidence: likely

## Row tooltips never show for a menu drawn in a shadow root or another document
- where: packages/ui/src/components/Menu/MenuPanel.tsx:129 (MenuPanel)
- scenario: a menu whose panel portals into a shadow root or a popout's document. `MenuPanel` gives `RowTip` only a `rowId`, and `RowTip` looks it up with the ambient `document.getElementById`, which finds nothing there, so it clears the tip. The disabled reason or description of a row never appears. Every other lookup in the panel goes through `byIdNear` for this reason.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/MenuPanel.tsx, packages/ui/src/components/Tree/RowTip.tsx
- size: function
- cause: ambient `document` lookup
- confidence: sure

## A context menu raised in another window or iframe opens at the wrong place
- where: packages/ui/src/components/Menu/useContextMenu.ts:29 (onContextMenu)
- scenario: the trigger is rendered into an iframe or popout while the one `ContextMenuHost` is mounted in the main window. `client` is sent as the trigger window's `clientX/clientY`, and `usePanelPlacement` reads it as a point of the panel's window, so in an iframe at (400, 300) the menu opens 400px left and 300px above the pointer. Button menus are mapped by `rectBetweenViews`; this path carries no window or trigger to map from.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/useContextMenu.ts, packages/ui/src/components/Menu/usePanelPlacement.ts, packages/routing/src/menus/menuHost.ts
- size: design
- cause: client point carries no window
- confidence: likely

## A text row disabled mid-edit keeps showing the text it refused
- where: packages/ui/src/components/Menu/MenuValue.tsx:59 (MenuTextValue)
- scenario: type in a text row, and have the menu redraw with that row `disabled`. The draft is not dropped, so the disabled row goes on showing the typed text instead of the value held, and `setText` refuses it at close. If a later redraw enables the row again, the abandoned draft is written when the menu closes. A number row drops its draft when it comes to refuse input.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/MenuValue.tsx
- size: function
- cause: draft not cleared on disable
- confidence: likely

## Disabling the row being edited leaves the open menu deaf to keys
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:195 (Panels)
- scenario: focus is in a number or text row's field when a redraw disables that row. The browser drops focus from a disabled input only after the commit, so the layout effect that returns focus to the panel still finds the input active (`focusIsNowhere` is false) and does nothing, and React hears no blur. Focus then falls to the body with the menu still open: arrows and Escape no longer reach it. A row that is removed, by contrast, does hand focus back.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/ContextMenuHost.tsx
- size: function
- cause: focus recovery handles removal but not disabling
- confidence: likely

## Editing a menu field on a touch device whose keyboard resizes the window closes the menu
- where: packages/ui/src/components/Menu/useDismiss.ts:38 (useDismiss)
- scenario: tap a number or text row's field in a browser or page where the on-screen keyboard shrinks the layout viewport (Firefox on Android, or `interactive-widget=resizes-content`). The keyboard's own `resize` reaches `closeMenu`, so the menu goes before anything can be typed. A resize while a field of the menu has focus should re-place the panels, which `usePanelPlacement` already does on `resize`.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/useDismiss.ts
- size: function
- cause: every resize is taken as a dismissal
- confidence: likely

## Moving diagonally from a color row to its picker closes the picker
- where: packages/ui/src/components/Menu/MenuPanel.tsx:58 (MenuPanel)
- scenario: open a color row's picker, which sits beside the row aligned to its top, and move the pointer down and across toward its lower part (the opacity slider). The path crosses the next row, whose hover moves the highlight, and `highlightKey !== picking` closes the picker before the pointer arrives. A submenu in the same place is held open by the controller's diagonal allowance; the picker's rectangle is never given to it.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/MenuPanel.tsx, packages/menu/src/hover.ts
- size: design
- cause: no diagonal allowance for a picker
- confidence: likely

## In a right-to-left menu under a left-to-right locale, the color picker opens on the wrong side
- where: packages/ui/src/components/Menu/MenuColorValue.tsx:38 (MenuColorValue)
- scenario: a menu opened from a `dir="rtl"` element with React Aria's locale left at English. Submenus follow `open.dir` and open to the left, but the picker's `placement="end top"` is resolved from React Aria's locale, so it opens to the right, back over where the menu was opened from. The two kinds of child panel answer the menu's direction differently.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/MenuColorValue.tsx, packages/ui/src/components/Menu/MenuRow.tsx, packages/ui/src/components/Menu/MenuPanel.tsx
- size: function
- cause: direction read from the locale, not the menu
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
