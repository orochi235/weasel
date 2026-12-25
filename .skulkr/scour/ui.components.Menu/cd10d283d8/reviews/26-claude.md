## A menu row drops an icon given as `{ name, mark }`
- where: packages/ui/src/components/Menu/MenuRow.tsx:103 (MenuRow)
- scenario: an action, pref leaf or enum option declares `icon: { name: 'ui:layer', mark: 'ui:markAdd' }`, which `IconSpec` accepts. `resolveMenu` and `valueRows` pass it through as `entry.icon`. The row tests `typeof e.icon === 'string'` and hands `resolveIcon` `undefined`, so the icon slot is blank. It should draw the marked glyph, as bars and forms do from the same spec: `resolveIcon` takes both forms.
- evidence: read
- severity: medium
- size: line
- cause: string-only guard ahead of a resolver that takes any icon spec
- confidence: sure

## Clicking a color row whose picker is open reopens the picker instead of closing it
- where: packages/ui/src/components/Menu/MenuPanel.tsx:49 (activate)
- scenario: click a color row, so its picker opens and its dialog takes focus. Click the row again with a real mouse. The mousedown focuses the panel (`tabIndex={-1}`), so React Aria's `useOverlay` (`shouldCloseOnBlur: true` in `usePopover`) sees focus leave to the panel and calls `onOpenChange(false)` → `onPicked` → `setPicking(null)`. The click that follows runs `activate`, reads `was === null`, and opens it again. It should close, as `MenuPicker.test.tsx` states; that test fires a bare `click` with no focus move, so it does not see this.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/MenuPanel.tsx, packages/ui/src/components/Menu/MenuColorValue.tsx
- size: function
- cause: close on focus-out followed by a toggle on the same press
- confidence: likely

## A submenu row's description tooltip covers the submenu it opened
- where: packages/ui/src/components/Menu/MenuPanel.tsx:127 (MenuPanel, the `RowTip`)
- scenario: hover a submenu row that has a `description`. Its panel opens at the row's right edge after 200 ms, and the row's tooltip opens after 300 ms, also placed `right` of the same row, at the same `--wzl-z-popover` rank. The row stays highlighted while its child is open, so the tooltip stays over the submenu's first rows for as long as the submenu is used. `RowTip` is passed `why` with no regard to `props.childOpen`; it should say nothing once the child is open.
- evidence: read
- severity: medium
- size: line
- cause: row tip not suppressed while the row's child panel is open
- confidence: sure

## Row tooltips never show in a menu drawn in a shadow root or another document
- where: packages/ui/src/components/Menu/MenuPanel.tsx:127 (MenuPanel, the `RowTip`)
- scenario: a menu portaled into a shadow root or a popout or iframe, which `menuDom` supports on purpose. The panel gives `RowTip` only `rowId`, which it looks up with the ambient `document.getElementById`. That finds nothing there, so resting on a disabled row shows no reason and no row shows its description. Every other lookup in the panel uses `byIdNear`; the tip should be handed the row's element through its `el` prop.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/MenuPanel.tsx, packages/ui/src/components/Tree/RowTip.tsx
- size: function
- cause: id lookup in the ambient document
- confidence: sure

## An open menu near the right edge truncates its rows when a redraw makes them wider
- where: packages/ui/src/components/Menu/usePanelPlacement.ts:91 (placePanel)
- scenario: a 190px menu is open at x=800 in a 1000px viewport, and a redraw or an edited value makes a row need 300px. The panel is `position: fixed` with an inline `left` and no width, so CSS shrink-to-fit limits it to the 200px right of `left`, and the grid's `minmax(0, …)` tracks let the rows shrink with an ellipsis. `placePanel` reads that squeezed `offsetWidth` (200), finds that it fits, and leaves the panel where it is. The panel should take its 300px and move left, as it would if opened with those rows. The size has to be measured independently of the current `left`, for example with `width: max-content` under the existing max width.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/Menu.module.css, packages/ui/src/components/Menu/usePanelPlacement.ts
- size: line
- cause: natural size measured under shrink-to-fit at the old position
- confidence: sure

## Menu placement counts the page's scrollbar as room
- where: packages/ui/src/components/Menu/usePanelPlacement.ts:21 (usePanelPlacement)
- scenario: a page with a classic 15px vertical scrollbar (Windows, Linux, or macOS set to always show them). Bounds are `innerWidth` × `innerHeight`, which include the scrollbars, so a menu whose right edge lands in the last 15px is judged to fit and is not flipped. A clamped one is set flush to `innerWidth`. Either way its right edge, where shortcuts and carets are, is drawn under the scrollbar. The kit's other overlays bound themselves by the root's `clientWidth`/`clientHeight` (`overlays/overlayFrame.ts:46`).
- evidence: read
- severity: medium
- size: line
- cause: innerWidth used where the visible client width is meant
- confidence: sure

## A context menu raised in another window or frame opens at that window's coordinates in the host's
- where: packages/ui/src/components/Menu/usePanelPlacement.ts:95 (placePanel)
- scenario: `ContextMenuHost` is mounted once in the main window, and an element portaled into an iframe or a popout under the same `ActionsProvider` uses `useContextMenu`. The handler sends `client: { x: e.clientX, y: e.clientY }` in the element's own viewport, with nothing naming that viewport. `placePanel` uses it as a point in the panel's viewport. For an iframe at (400, 300), the menu appears 400px left of and 300px above the pointer. The button path converts its anchor with `rectBetweenViews`; the pointer path has no equivalent.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/useContextMenu.ts, packages/ui/src/components/Menu/usePanelPlacement.ts, packages/routing/src/menus/menuHost.ts
- size: design
- cause: client point carried without the view it was measured in
- confidence: likely

## Keyboard focus is lost when the row being edited becomes disabled
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:193 (Panels, the focus effect)
- scenario: focus is in a number or text row's field, and a redraw makes that entry `disabled` with no `disabledReason`, which sets the input natively `disabled`. In the layout effect the input is still `activeElement`, so `focusIsNowhere(deepest)` is false and the panel is not focused. The browser then drops focus from the disabled input to the body, and nothing runs the effect again. The menu stays open but Escape, the arrows and typeahead no longer reach it. A row that is removed, rather than disabled, does hand focus to the panel.
- evidence: read
- severity: low
- size: function
- cause: focus recovery checked before the browser drops focus from a disabled field
- confidence: likely

## Typing in a text row with no value and erasing it writes an empty string
- where: packages/ui/src/components/Menu/MenuValue.tsx:69 (MenuTextValue, `end`)
- scenario: a text entry with `value: undefined` ("none") shows an empty field. Type `a`, press Backspace, then Enter, or click away. The draft is `''`, not null, so `c.setText(e, '')` runs. The controller compares it with the held `undefined`, sees a change, and calls the entry's `set('')`, though the field reads exactly as it did when the edit began. A draft equal to what the field showed should end with no write.
- evidence: read
- severity: low
- size: line
- cause: "none" shown as `''` but compared as `undefined`
- confidence: likely

## Editing a value row closes the menu where the on-screen keyboard resizes the page
- where: packages/ui/src/components/Menu/useDismiss.ts:39 (useDismiss)
- scenario: on a touch device whose keyboard resizes the layout viewport, such as a page whose viewport meta sets `interactive-widget=resizes-content`, tap a number or text row. The field takes focus, the keyboard opens, the window fires `resize`, and `closeMenu` runs, so the menu closes before anything can be typed. The `blur` handler makes an exception for a color input in the menu; `resize` makes none for a focused field.
- evidence: read
- severity: low
- size: function
- cause: every window resize treated as a dismissal
- confidence: likely

## A menu anchored across frames is off by the iframe's padding
- where: packages/ui/src/components/Menu/menuDom.ts:39 (viewportOrigin)
- scenario: a menu button inside an `<iframe style="padding: 20px">` whose menu portals to the parent page. The frame's viewport starts at its content box, but `viewportOrigin` adds only the frame's rect and border (`clientLeft`/`clientTop`), so the menu opens 20px left of and 20px above the button.
- evidence: read
- severity: low
- size: line
- cause: iframe content offset leaves out padding
- confidence: sure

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
