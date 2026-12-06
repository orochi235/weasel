## Palette's still-pointer guard lets the first synthetic mousemove after a scroll steal the keyboard highlight
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:89 (PaletteList onPointerMove)
- scenario: Open the palette by shortcut with the mouse resting where the list will draw, and never move it. Press ArrowDown until the highlight passes the visible rows, so `scrollIntoView` scrolls the list. Chrome sends a fake `mousemove` at the unchanged screen point to whichever row is now under the pointer. `pointerAt.current` is still `null`, so the guard does not apply. The move is taken as real, `onHighlight` picks the row under the pointer, and the highlight jumps away from where the arrows put it. The next arrow press steps from the wrong row. The guard only works once some earlier move has seeded `pointerAt`. It should also ignore a move that has not actually moved (`movementX === 0 && movementY === 0`), or seed the position when the list mounts.
- evidence: read
- severity: medium
- size: line
- cause: guard unseeded until the first move
- confidence: likely

## Files read
packages/ui/src/components/CommandPalette/CommandPalette.tsx
packages/ui/src/components/CommandPalette/index.ts
packages/ui/src/components/CommandPalette/selectionSummary.ts
packages/ui/src/components/CommandPalette/usePaletteItems.ts
packages/ui/src/components/ControlSize/ControlSize.stories.module.css
packages/ui/src/components/ControlSize/ControlSize.stories.tsx
packages/ui/src/components/ControlSize/ControlSize.tsx
packages/ui/src/components/ControlSize/index.ts
packages/ui/src/components/CycleButton/CycleButton.stories.module.css
packages/ui/src/components/CycleButton/CycleButton.stories.tsx
packages/ui/src/components/CycleButton/CycleButton.tsx
packages/ui/src/components/CycleButton/index.ts
packages/ui/src/components/DataGrid/DataGrid.module.css
packages/ui/src/components/DataGrid/DataGrid.stories.module.css
packages/ui/src/components/DataGrid/DataGrid.stories.tsx
packages/ui/src/components/DataGrid/DataGrid.tsx
packages/ui/src/components/DataGrid/DataGridHead.tsx
packages/ui/src/components/DataGrid/DataGridRow.tsx

<!-- done: 1 findings, files read: 18 -->
