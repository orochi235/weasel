## A redraw of the open menu (same seq, new entries) tears down and rebuilds the controller, collapsing submenus and resetting the highlight
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:73 (OpenPanels, controller layout effect)
- scenario: the menu host's `changed` (packages/routing/src/menus/menuHost.ts:103) redraws an open menu as `{ ...open, entries }` with the same `seq` whenever a def with its id is defined or undefined (a component with `useMenus` mounting, remounting, or passing a new array). `OpenPanels` is keyed by `open.seq`, so it stays mounted, but its effect depends on `open`. It disposes the controller (flushing every field draft early) and builds a new one. Any open submenu closes, the keyboard highlight goes back to none or the first row, a field being edited in a submenu unmounts, and the root panel re-places (`root` is memoized on `open`). The user sees the menu reset under them. It should carry the stack over, or only swap the entries.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/ContextMenuHost.tsx, packages/menu/src/controller.ts
- size: function
- cause: controller lifetime keyed on the `open` object rather than its seq
- confidence: likely

## A submenu stays where it was when its parent panel scrolls
- where: packages/ui/src/components/Menu/MenuPanel.tsx:128 (usePlacement)
- scenario: the panel is `max-height: 100vh; overflow-y: auto`. In a tall root menu, open a submenu, then scroll the root with the wheel (a wheel inside a panel does not dismiss the menu). The parent row moves, but the submenu is placed only on mount and on resize (`watchResize`), so it floats detached from its row. The controller's `setPanel` rects also go stale, which skews the diagonal-hover grace. A submenu should re-place, or close, when an ancestor panel scrolls.
- evidence: read
- severity: low
- size: function
- cause: placement not tied to the parent panel's scroll
- confidence: likely

## A submenu opening by hover pulls focus out of a field being edited in the parent panel
- where: packages/ui/src/components/Menu/ContextMenuHost.tsx:138 (Panels, `focus` prop) / MenuPanel.tsx:47
- scenario: the user is typing into a number or text row's field in the root panel and moves the pointer across a submenu row. After the open delay, `stack` grows. `focus` moves to the deepest panel and its layout effect calls `.focus()`. The field blurs mid-edit: a text row commits a half-typed value on blur, and typing continues into the submenu as typeahead. Only a submenu the user opened by keyboard, or one opened while focus is on a panel, should take focus.
- evidence: read
- severity: low
- size: line
- cause: focus target chosen from stack depth alone, ignoring focus inside a field
- confidence: likely

## Typeahead ignores characters typed with AltGr
- where: packages/ui/src/components/Menu/MenuPanel.tsx:68 (onKeyDown)
- scenario: on Windows, AltGr reports `ctrlKey && altKey`. Many European layouts need it for letters: Polish ą ę ł ś ż, among others. `if (e.ctrlKey || e.metaKey || e.altKey) return;` treats each such keystroke as a command, so typeahead and access letters never reach a label beginning with one of those letters. It should exclude `e.getModifierState('AltGraph')`.
- evidence: read
- severity: low
- size: line
- cause: AltGr not told apart from Ctrl+Alt
- confidence: likely

## A panel's open color picker follows a row index, which survives a change of the panel's entries
- where: packages/ui/src/components/Menu/MenuPanel.tsx:32 (picking state)
- scenario: `picking` stores a row index in state that lives as long as the panel. The root panel keeps its key across a redraw (see the first finding) and its entries are swapped in place. If a row is inserted or removed before the open color row, `picking === i` now matches a different row. The picker closes on the row the user was editing (or opens on another color row), and the change of row there writes to that row's entry. It should key the state by `entry.key`.
- evidence: read
- severity: low
- size: line
- cause: state keyed by index, not entry key
- confidence: likely

## A context menu raised from the keyboard in Safari opens as a pointer menu
- where: packages/ui/src/components/Menu/useContextMenu.ts:24 (fromKeyboard)
- scenario: WebKit fires `contextmenu` as a plain MouseEvent, with no `pointerType` and no `mozInputSource`. A menu raised by the keyboard there is classed as `'pointer'`, so its first row is not highlighted, and arrow keys start from nothing, unlike in Chromium and Firefox. It could fall back to `detail === 0` or zero `screenX` and `screenY`.
- evidence: read
- severity: low
- size: line
- cause: browser-specific detection with no WebKit branch
- confidence: likely

## The panel's `max-height: 100vh` disagrees with the `innerHeight` bounds placement uses
- where: packages/ui/src/components/Menu/Menu.module.css:9 (.panel)
- scenario: placement clamps to `window.innerHeight`, but on mobile `100vh` is the large viewport (the height with the address bar hidden). A long menu grows taller than the visible area, so its last rows sit off-screen and cannot be scrolled into view within the panel. Inside a magnified containing block, `100vh` in block px is also scaled past the viewport. It should use `100dvh` (or a max-height derived from the placement bounds).
- evidence: read
- severity: low
- size: line
- cause: vh unit vs innerHeight bounds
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
packages/ui/src/components/Menu/menuParts.ts
packages/ui/src/components/Menu/menuUnder.ts
packages/ui/src/components/Menu/useContextMenu.ts
packages/ui/src/components/Menu/useDismiss.ts
packages/ui/src/components/Menu/useMenuPortal.tsx
packages/ui/src/components/Menu/useMenuTrigger.tsx

<!-- done: 7 findings, files read: 16 -->
