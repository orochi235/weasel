## The 100% command jumps away from the current page
- where: apps/guide-stoat/src/steps/32-editor/commands.ts:58 (useCommands)
- scenario: Switch to the second page and choose 100%. Assigning HOME_VIEW resets the pan to the world origin as well as resetting zoom, so the editor jumps back to the first page. A zoom-level command should keep the current canvas center in view, as Zoom In and Zoom Out do.
- evidence: read
- severity: medium
- size: line
- cause: replacing the entire view to set its scale
- confidence: sure

## The paste status attributes all omissions to the first reason
- where: apps/guide-stoat/src/steps/32-editor/clipboard.ts:20 (omissionNote)
- scenario: Paste a selection containing a link copied without its endpoints and a node whose container was omitted. The status counts both omissions but describes both using whichever reason appeared first. The status should distinguish the reasons or explicitly describe just the first omission.
- evidence: read
- severity: low
- size: function
- cause: total count paired with one reason
- confidence: sure

## Hidden boxes still attract connection drags
- where: apps/guide-stoat/src/steps/32-editor/centers.ts:17 (BOX_CENTERS.collect)
- scenario: Hide Work in the tree, then drag a connector from Start within snapping distance of Work's former center. Render order still contains Work and its drawn bounds can still be computed, so the preview jumps to an invisible target that the release pick will skip.
- evidence: read
- severity: medium
- size: line
- cause: snap candidates ignore effective scene visibility
- confidence: sure

## Resizing a starter box leaves its label centered in the old bounds
- where: apps/guide-stoat/src/steps/32-editor/document.ts:49 (label)
- scenario: Drag Start's right resize handle to double its width. The label still lays out in its original 120-by-80 child rectangle and appears left of center. It should remain centered in the new box and wrap to the new width.
- evidence: read
- severity: medium
- size: design
- cause: fixed child pose independent of the parent size
- confidence: sure

## An earlier Open can replace a newer document
- where: apps/guide-stoat/src/steps/32-editor/commands.ts:42 (useCommands)
- scenario: Choose a large saved file containing embedded images, then choose New while the file's text is still being read. The old Open can finish afterward and replace the new document and its history. The later document command should supersede a pending Open.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/file.ts
- size: design
- cause: asynchronous Open loads without checking whether it is still current
- confidence: sure

## Hiding a page in the tree leaves its paper visible
- where: apps/guide-stoat/src/steps/32-editor/Stoat.tsx:159 (StoatEditor)
- scenario: Uncheck page-2 in the tree. Its contents disappear, but both canvases still show the white page because their shared paper layer receives every placed page, including hidden pages. The visibility toggle should hide the page's paper along with its contents.
- evidence: read
- severity: low
- size: function
- cause: paper layer is built from unfiltered page placements
- confidence: sure

## Files read

apps/guide-stoat/src/steps/32-editor/Stoat.tsx
apps/guide-stoat/src/steps/32-editor/StylePanel.tsx
apps/guide-stoat/src/steps/32-editor/TreePanel.tsx
apps/guide-stoat/src/steps/32-editor/arrange.ts
apps/guide-stoat/src/steps/32-editor/centers.ts
apps/guide-stoat/src/steps/32-editor/clipboard.ts
apps/guide-stoat/src/steps/32-editor/commands.ts
apps/guide-stoat/src/steps/32-editor/connect.ts
apps/guide-stoat/src/steps/32-editor/cursors.ts
apps/guide-stoat/src/steps/32-editor/document.ts
apps/guide-stoat/src/steps/32-editor/drawBox.ts

<!-- done: 6 findings, files read: 11 -->
