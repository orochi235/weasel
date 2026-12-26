## Sidebar fit leaves one pixel less than the promised minimum canvas width
- where: apps/guide-stoat/src/steps/30-kit/sideFit.ts:7 (useSideFit)
- scenario: In a side-by-side frame where the window limits the sidebar width, press End on the resize handle. The fit uses up the room down to a 160 px canvas but reserves only 4 px for the separator. ResizeHandle.module.css gives the separator a 4 px content width and a 1 px left border, so the stage receives 159 px. At the stacking threshold, the same calculation keeps the panels beside the canvas one pixel past the point where they fit.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/30-kit/sideFit.ts
- size: line
- cause: separator border omitted from fit calculation
- confidence: sure

## Sidebar fit keeps the old scrollbar allowance when the scrollbar style changes
- where: apps/guide-stoat/src/steps/30-kit/sideFit.ts:29 (useSideFit)
- scenario: Open Stoat in a fixed-width frame near the stacking breakpoint on a platform with overlay scrollbars, then switch the system to always show scrollbars while the app is open. The sidebar's stable gutter now takes layout space, but the body's width stays the same. The fit still uses the old border-only allowance and keeps the sidebar beside the canvas even when the canvas has fallen below 160 px. It should measure the changed sidebar chrome and stack at the new threshold.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/30-kit/sideFit.ts
- size: function
- cause: sidebar chrome measurement depends only on body width
- confidence: likely

## Stacking the panels still leaves the overview wider than a narrow frame
- where: apps/guide-stoat/src/steps/30-kit/sideFit.ts:37 (useSideFit)
- scenario: Embed the Chapter 30 demo in a 240 px-wide frame. After the app padding, sidebar border, and any scrollbar gutter, the stacked sidebar has less than 240 px of usable width. The stacked CSS shrinks the panel wrapper to 100%, but the overview canvas still uses the fixed 240 px from shell.ts. The sidebar scrolls horizontally to show the rest of the overview, even though the fit switched to the stacked layout. The overview should fit the stacked panel's available width.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/30-kit/sideFit.ts, apps/guide-stoat/src/steps/30-kit/Stoat.tsx
- size: function
- cause: stacked layout leaves overview at fixed width
- confidence: sure

## File status can disappear behind More as soon as an Open finishes
- where: apps/guide-stoat/src/steps/30-kit/toolbars.tsx:126 (FileBar)
- scenario: In a narrow frame, open a malformed JSON file with an ordinary descriptive filename. The file loader returns a status containing the filename and parser error. Bar.Readout never wraps, and the enclosing Toolbar uses overflow="menu", so a message wider than the File bar's row moves into the closed More popover. The only error feedback is out of sight when the command completes. The readout should make the result visible without a second interaction.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/30-kit/toolbars.tsx, apps/guide-stoat/src/steps/30-kit/Stoat.tsx
- size: function
- cause: command feedback participates in toolbar overflow
- confidence: sure

## Files read

apps/guide-stoat/src/steps/30-kit/menus.ts
apps/guide-stoat/src/steps/30-kit/prefs.ts
apps/guide-stoat/src/steps/30-kit/preset.ts
apps/guide-stoat/src/steps/30-kit/shell.ts
apps/guide-stoat/src/steps/30-kit/sideFit.ts
apps/guide-stoat/src/steps/30-kit/toolbars.tsx

<!-- done: 4 findings, files read: 6 -->
