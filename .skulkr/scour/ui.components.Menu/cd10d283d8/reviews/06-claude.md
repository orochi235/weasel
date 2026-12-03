## A number row's uncommitted draft survives a commit that lands on the starting value, and is written back when the menu closes
- where: packages/ui/src/components/Menu/MenuValue.tsx:31 (MenuNumberValue)
- scenario: Value is 10. The user types "12" (`onInput(12)`, `typed = 12`), edits back to "10", and presses Enter or blurs. `commitTyped` in `NumberField/useUnitTyping.ts:150-151` sees `next === typing.from`, so it calls `onInput(10)` rather than `onChange`, and `typed.current` stays 10. Arrow-stepping inside the field when the value is pinned at `max` does the same thing (`useUnitTyping.ts:93-94`: `onInput(next)` with no `onChange` when nothing changed). The value then changes another way while the menu stays open, for example a step key with the panel focused (controller `step` effect → `numbers.spin`). When the menu closes, the `useMenuDraft` flush calls `c.setNumber(e, 10)` and reverts that change. Even with no later change, it writes the unchanged value a second time. The draft should be dropped whenever the field settles; MenuNumberValue clears it only on `onChange` and `onCancel`.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/MenuValue.tsx
- size: function
- cause: draft cleared only on onChange/onCancel, but a no-op settle ends in onInput
- confidence: likely

## A submenu that opens under the pointer takes focus from a field the user is typing in
- where: packages/ui/src/components/Menu/MenuPanel.tsx:47 (MenuPanel focus effect), packages/ui/src/components/Menu/ContextMenuHost.tsx:137 (Panels, `focus=` prop)
- scenario: The user clicks into a number or text row's field in the root panel and starts typing. The pointer drifts onto a submenu row ("Arrange ▸"), and after `SUBMENU_OPEN_MS` the controller pushes the submenu level. The new panel mounts with `focus={focusable && level === stack.length - 1}` = true and calls `ref.current.focus()`. The field blurs and commits half-typed text, and the next keystrokes go to the submenu's typeahead. When the pointer goes back, the root panel gets `focus` true again and focuses itself, not the field. A panel should not take focus when focus is already in a field inside the menu.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/ContextMenuHost.tsx, packages/ui/src/components/Menu/MenuPanel.tsx
- size: function
- cause: focus prop derived from stack depth only, ignoring a focused field
- confidence: likely

## A submenu stays put when its parent panel scrolls, detaching from its row
- where: packages/ui/src/components/Menu/MenuPanel.tsx:135 (usePlacement)
- scenario: The root panel is taller than the viewport (`max-height: 100vh; overflow-y: auto`) and a submenu is open. The user scrolls the root panel with the wheel (a wheel inside the panel is not a dismiss). `usePlacement` re-places the submenu only on its own resize (`watchResize(el, place)`), so it stays where the parent row used to be. `c.setPanel` keeps the stale rect too, so the controller's diagonal-aim test uses the wrong geometry. The submenu should re-place when the parent panel scrolls.
- evidence: read
- severity: low
- size: function
- cause: placement listens to own resize only, not parent scroll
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

<!-- done: 3 findings, files read: 16 -->
