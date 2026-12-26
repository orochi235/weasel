## A connection can snap to an obscured box and link to a different box
- where: apps/guide-stoat/src/steps/32-editor/connect.ts:76 (connectAction)
- scenario: Draw a second box over Work's center with its own center more than 24 screen pixels away. Drag Start's handle near Work's center. The center source can pull the preview to Work's center, but on release the topmost-box picker there returns the box drawn over it. Only centers where the drop picks that same box should be offered.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/21-surfaces/centers.ts
- size: line
- cause: unfiltered center source does not share the release picker
- confidence: sure

## Zoom-out input can zoom in after fitting a large page
- where: apps/guide-stoat/src/steps/32-editor/commands.ts:16 (VIEWPORT)
- scenario: Open a saved Stoat document with a page large enough to fit at 20%. The Zoom out button leaves the view at 20%, but Mod+- or a zoom-out wheel tick passes its smaller scale through the viewport action's 25% minimum and zooms in to 25%. The same intent should leave the scale alone in both paths.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/defaults/viewportZoom.ts
- size: function
- cause: out-of-range directional guard is local to toolbar zoom
- confidence: sure

## The overview can open a new document still zoomed into the old one
- where: apps/guide-stoat/src/steps/32-editor/Stoat.tsx:223 (StoatEditor)
- scenario: Zoom the overview into Start, then choose New without changing the default page sizes or positions. The document counter refits the main canvas, but the memoized run is unchanged, so the overview effect never runs and the second page remains out of view. The overview should fit the new document's page run.
- evidence: read
- severity: low
- size: line
- cause: overview fit depends on run geometry without the document counter
- confidence: sure

## Add page uses Letter for the first page of a page-free document
- where: apps/guide-stoat/src/steps/32-editor/Stoat.tsx:152 (StoatEditor)
- scenario: Open a valid Stoat snapshot with no page run, then click Add page. With no neighboring page to copy, usePages takes its default Letter dimensions. Stoat declares 600 by 300 as the size Add page uses when starting a page run.
- evidence: read
- severity: low
- size: line
- cause: missing firstPage option
- confidence: sure

## New keeps the selection from the document it replaced
- where: apps/guide-stoat/src/steps/32-editor/document.ts:119 (loadFirstDocument)
- scenario: Select Start, invoke New, then press Delete. The new document also has an unlocked node with id start. Scene.loadState keeps legal selection IDs, so Delete acts on the new Start even though the user only selected it in the previous document. New should start with an empty selection.
- evidence: read
- severity: medium
- size: line
- cause: in-place load retains selection by reused node ID
- confidence: sure

## Files read

apps/guide-stoat/src/steps/32-editor/Stoat.tsx
apps/guide-stoat/src/steps/32-editor/arrange.ts
apps/guide-stoat/src/steps/32-editor/commands.ts
apps/guide-stoat/src/steps/32-editor/connect.ts
apps/guide-stoat/src/steps/32-editor/document.ts

<!-- done: 5 findings, files read: 5 -->
