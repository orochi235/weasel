## The palette's scroll guard lets the first synthetic mousemove after a keyboard scroll steal the highlight
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:86 (PaletteList onPointerMove)
- scenario: the palette opens centered, so the pointer often rests over the list without having moved since it mounted, which leaves `pointerAt.current` null. The user presses ArrowDown until `scrollIntoView` scrolls the list. The browser fires a mousemove for the row now under the still pointer. With `at` null, the guard can't recognize it as synthetic, so it records the coordinates and calls `onHighlight` for the row under the pointer. The keyboard highlight jumps to that row, and Enter runs the wrong entry. The guard should treat the first event as a baseline only, without picking a row, or seed `pointerAt` from the position before the scroll.
- evidence: read
- severity: low
- size: line
- cause: guard has no baseline until the first real move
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
