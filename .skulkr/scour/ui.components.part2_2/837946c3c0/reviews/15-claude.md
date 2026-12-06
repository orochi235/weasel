## The palette's still-pointer guard accepts the first mousemove after open, so a scroll still hijacks the highlight
- where: packages/ui/src/components/CommandPalette/CommandPalette.tsx:86 (PaletteList onPointerMove)
- scenario: the pointer is parked where the palette opens (it centers on screen) and never moves. The user presses ArrowDown until the list scrolls. The browser reports the rows sliding under the still pointer (Chrome sends a mousemove at the same coordinates after a scroll or relayout). `pointerAt.current` is still `null`, because no move has been recorded since mount, so the guard lets that event through and `onHighlight(idx)` moves the highlight from the arrowed row to the row under the pointer. The next Enter then runs the wrong entry. The guard only works once a first real move has seeded `pointerAt`. It should treat the first event after mount as a baseline and not as a move.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CommandPalette/CommandPalette.tsx
- size: line
- cause: unseeded pointer baseline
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
