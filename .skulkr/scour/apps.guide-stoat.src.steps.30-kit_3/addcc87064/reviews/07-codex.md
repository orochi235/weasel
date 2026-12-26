## Sidebar fit keeps a stale scrollbar allowance when the frame width stays fixed
- where: apps/guide-stoat/src/steps/30-kit/sideFit.ts:29 (useSideFit)
- scenario: Open Stoat in a fixed-width frame and widen the panels to the seam's limit. On a Mac set to show scrollbars automatically, switch to always showing scrollbars while the page is open. The sidebar now reserves classic scrollbar space through `scrollbar-gutter: stable`, but the body width stays the same and the effect keeps the overlay-scrollbar allowance. The sidebar consumes some of the 160 px reserved for the canvas. On a frame close to the cutoff it can also leave the panels beside the canvas when they should stack.
- evidence: read
- severity: low
- fix:
- size: function
- cause: sidebar chrome measured only when body width changes
- confidence: likely

## File status can be hidden by the change it is meant to announce
- where: apps/guide-stoat/src/steps/30-kit/toolbars.tsx:125 (FileBar)
- scenario: In a narrow frame where the File toolbar fits its commands and grid control, open a document or paste content that reports an omission. The new status can exceed the remaining width. The bar folds trailing items into its closed More menu and measures them in a hidden lane, so the output with the result disappears from view and is unavailable as live feedback. The result should be visible or announced without opening More.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: status output placed in the toolbar's foldable items
- confidence: sure

## Turning off snapping to other boxes also disables Alt-hover measurement
- where: apps/guide-stoat/src/steps/30-kit/prefs.ts:33 (STOAT_PREFS)
- scenario: Keep the main Snap switch on, turn off To other boxes, select a box, and hold Alt while hovering another box. The distance readout disappears because Stoat removes the entire spacing-hints preset when this preference is off. The preference describes alignment while dragging, so the separate Alt-hover measurement should still work.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/30-kit/Stoat.tsx
- size: function
- cause: one preference gates both snap sources and distance readout
- confidence: sure

## Files read

apps/guide-stoat/src/steps/30-kit/menus.ts
apps/guide-stoat/src/steps/30-kit/prefs.ts
apps/guide-stoat/src/steps/30-kit/preset.ts
apps/guide-stoat/src/steps/30-kit/shell.ts
apps/guide-stoat/src/steps/30-kit/sideFit.ts
apps/guide-stoat/src/steps/30-kit/toolbars.tsx

<!-- done: 3 findings, files read: 6 -->
