## Escape leaves a pointer session alive after the stencil palette unmounts
- where: apps/guide-stoat/src/steps/28-menus/StencilPalette.tsx:78 (StencilPalette)
- scenario: Hold a stencil button, press Escape, and unmount the guide while the pointer is still held. The carry is removed from the palette's cleanup set before the replacement pointer session opens. Its document and window listeners survive unmount, and a later release can arm a window-wide click suppressor on the new screen. Unmount should end both sessions.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/28-menus/StencilPalette.tsx
- size: function
- cause: untracked release session
- confidence: sure

## A stencil previews a drop that the locked boxes layer will refuse
- where: apps/guide-stoat/src/steps/28-menus/stencilDrop.ts:32 (dropStencilAction)
- scenario: Lock the Boxes layer in Paint order, then drag Note over the workspace. The carry still paints its normal insertion outline and accepts the release. BoxInsert resolves to the boxes layer, refuses the commit, and the palette removes the ghost with no box or refusal feedback. The preview should reflect that the current drop cannot insert.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/28-menus/stencilDrop.ts, apps/guide-stoat/src/steps/27-clipboard/BoxInsert.tsx
- size: function
- cause: preview ignores insert refusal
- confidence: sure

## A short release outside a stencil button still inserts it
- where: apps/guide-stoat/src/steps/28-menus/StencilPalette.tsx:71 (StencilPalette)
- scenario: Press the outer edge of a stencil button and release just outside that button, moving less than the drag threshold. The carry captures from pointerdown, so the captured release generates a click on the stencil button even though the pointer is outside. The click inserts a box at the canvas center. Releasing outside before a carry starts should cancel the button press.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/28-menus/StencilPalette.tsx
- size: function
- cause: pointer capture before drag threshold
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
