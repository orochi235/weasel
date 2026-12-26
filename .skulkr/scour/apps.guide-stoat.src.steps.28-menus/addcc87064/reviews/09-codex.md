## Escaping a stencil drag leaves a pointer session outside the palette's teardown
- where: apps/guide-stoat/src/steps/28-menus/StencilPalette.tsx:78 (StencilPalette)
- scenario: Start carrying Note, press Escape while still holding the pointer, then navigate away from the example with the keyboard before releasing. Escape removes the carry from the tracked set but opens a second pointer session. Unmount cancels only the tracked carries, so document and window listeners from the second session remain and can still arm a window-wide click suppressor when the pointer is released. Unmount should retire both sessions.
- evidence: read
- severity: low
- fix: none outside StencilPalette.tsx
- size: function
- cause: untracked post-Escape pointer session
- confidence: sure

## Alternating Edit → Paste and the paste shortcut stacks identical copies
- where: apps/guide-stoat/src/steps/28-menus/Stoat.tsx:144 (StoatEditor)
- scenario: Copy Start, choose Edit → Paste, then press Cmd+V or Ctrl+V on the same canvas. With the system clipboard write available, both paste the same snapshot, but both use the first cascade offset and the second copy covers the first. Each paste in the sequence should advance the offset. The menu invokes the in-memory hook's run, while DOM ingestion keeps an independent run keyed by its adapter and clipboard text.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/28-menus/clipboard.ts, packages/editing/src/clipboard/clipboardOps.ts, packages/editing/src/ingest/weaselJsonHandler.ts
- size: design
- cause: independent paste runs for the same copied payload
- confidence: sure

## Arrange keys can edit the selection during a move whose release uses the old poses
- where: apps/guide-stoat/src/steps/28-menus/arrange.ts:10 (ARRANGE)
- scenario: Select two boxes on the same page at different heights, start dragging the selection across the page, and press A then T before releasing. The Arrange leader and Align Top binding are phase-unrestricted, so Align Top writes a history entry during the move. Move still computes its release from the poses it captured before that entry, so releasing can restore the original vertical offsets and undo the visible alignment. Arrange should wait until the move has finished, as the app's Add box binding does.
- evidence: read
- severity: medium
- fix: none outside arrange.ts
- size: function
- cause: scene-editing keymap bindings active during a drag
- confidence: likely

## Files read

apps/guide-stoat/src/steps/28-menus/CommandDialogs.tsx
apps/guide-stoat/src/steps/28-menus/StencilPalette.tsx
apps/guide-stoat/src/steps/28-menus/Stoat.tsx
apps/guide-stoat/src/steps/28-menus/StoatMenuBar.tsx
apps/guide-stoat/src/steps/28-menus/arrange.ts
apps/guide-stoat/src/steps/28-menus/clipboard.ts
apps/guide-stoat/src/steps/28-menus/menus.ts
apps/guide-stoat/src/steps/28-menus/preset.ts
apps/guide-stoat/src/steps/28-menus/stencilDrop.ts
apps/guide-stoat/src/steps/28-menus/stencilHandler.ts
<!-- done: 3 findings, files read: 10 -->
