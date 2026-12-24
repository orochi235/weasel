## Resizing a box in the overview bypasses Stoat's minimum size
- where: apps/guide-stoat/src/steps/30-kit/Stoat.tsx:242 (StoatEditor)
- scenario: Select a box and drag a resize handle inward in the overview. It edits the same scene as the main canvas, but its select tool lacks the 60-by-40 clamp supplied to the main canvas.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/30-kit/Stoat.tsx
- size: line
- cause: resize options passed to only one canvas
- confidence: sure

## Setting zoom to 100% jumps away from the current page
- where: apps/guide-stoat/src/steps/30-kit/commands.ts:76 (commandsOf)
- scenario: Use Next page to view the second page, then click 100%. The command replaces the pan with HOME_VIEW's origin as well as setting scale to one, so the view jumps back toward the first page instead of showing the current area at actual size.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/30-kit/commands.ts
- size: line
- cause: home view substituted for a zoom change
- confidence: sure

## Hidden boxes still attract connection drags
- where: apps/guide-stoat/src/steps/30-kit/centers.ts:17 (BOX_CENTERS.collect)
- scenario: Hide a box from Paint order, then drag another box's connection handle near the hidden box's former center. The snap source still offers that center, even though the release picker cannot pick the hidden box. A hidden box should offer no target.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/30-kit/centers.ts
- size: line
- cause: snap candidates skip scene visibility checks
- confidence: sure

## Hiding a page leaves its paper and caption visible
- where: apps/guide-stoat/src/steps/30-kit/Stoat.tsx:103 (StoatEditor)
- scenario: Uncheck page-1 in Paint order. The page's contents disappear, but the white sheet remains in both canvases and the caption remains on the main canvas. The page row's visibility control should hide the page drawing as well as its contents.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/30-kit/Stoat.tsx
- size: function
- cause: paper and captions use page placement without scene visibility
- confidence: sure

## Paste warnings remain after a later paste succeeds fully
- where: apps/guide-stoat/src/steps/30-kit/clipboard.ts:36 (useStoatClipboard)
- scenario: Copy a link alone and paste to get an omission warning. Then copy and paste a plain box. The complete paste leaves the old warning in the status line because materializePaste only calls the omission callback for a nonempty omission list.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/30-kit/clipboard.ts, apps/guide-stoat/src/steps/30-kit/Stoat.tsx
- size: function
- cause: paste status is updated only on omissions
- confidence: sure

## Files read

apps/guide-stoat/src/steps/30-kit/Stoat.tsx
apps/guide-stoat/src/steps/30-kit/StoatMenuBar.tsx
apps/guide-stoat/src/steps/30-kit/StylePanel.tsx
apps/guide-stoat/src/steps/30-kit/TreePanel.tsx
apps/guide-stoat/src/steps/30-kit/arrange.ts
apps/guide-stoat/src/steps/30-kit/centers.ts
apps/guide-stoat/src/steps/30-kit/clipboard.ts
apps/guide-stoat/src/steps/30-kit/commands.ts
apps/guide-stoat/src/steps/30-kit/connect.ts
apps/guide-stoat/src/steps/30-kit/document.ts
apps/guide-stoat/src/steps/30-kit/drawBox.ts

<!-- done: 5 findings, files read: 11 -->
