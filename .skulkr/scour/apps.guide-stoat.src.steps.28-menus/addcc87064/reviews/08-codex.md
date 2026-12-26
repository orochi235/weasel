## Unmounting after Escape leaves the stencil's release listener active
- where: apps/guide-stoat/src/steps/28-menus/StencilPalette.tsx:78 (StencilPalette)
- scenario: Start dragging a stencil, press Escape while holding the pointer, then switch guide steps with the keyboard before releasing. Escape removes the carry from the tracked set and opens a replacement pointer session. Unmount cancels only the tracked carries, so the replacement keeps its document and window listeners and can still suppress a click after the palette has gone.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: untracked release session
- confidence: sure

## Next page can take the user to a hidden page
- where: apps/guide-stoat/src/steps/28-menus/Stoat.tsx:169 (StoatEditor)
- scenario: Hide the second page with its visibility checkbox in Paint order, fit the first page, then choose View → Next page. The command chooses the hidden second page from the full page list and moves the camera there, even though the editor has removed its paper, caption, and visible contents. Navigation should skip hidden pages.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: navigation uses the unfiltered page list
- confidence: sure

## Keyboard menu-bar Paste can land at the mouse pointer
- where: apps/guide-stoat/src/steps/28-menus/clipboard.ts:40 (useStoatClipboard)
- scenario: Copy Start, leave the mouse over a different spot on the canvas, then open Edit by its keyboard access chord and choose Paste with the keyboard. Chapter 28 says menu-bar Paste uses the offset. The action supplies no world parameter, and the shared clipboard falls back to the last pointer position while the mouse is still over a canvas, so the copy lands there.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/28-menus/menus.ts
- size: function
- cause: omitted menu position falls through to the pointer
- confidence: sure

## The stencil drop preview promises an insertion on the locked boxes layer
- where: apps/guide-stoat/src/steps/28-menus/stencilDrop.ts:22 (dropStencilAction)
- scenario: Lock the boxes layer in Paint order and carry Note over a page. The action still takes the carry and draws the normal insertion outline. Releasing clears the outline without creating a box because BoxInsert.commit refuses the locked layer. The carry should decline or show the refusal in place of the normal insertion preview.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/27-clipboard/BoxInsert.tsx
- size: function
- cause: preview does not consult the insertion lock
- confidence: sure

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
<!-- done: 4 findings, files read: 10 -->
