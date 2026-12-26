## Add Page uses the editor's portrait default after opening a pageless Stoat file
- where: apps/guide-stoat/src/steps/32-editor/Stoat.tsx:152 (StoatEditor)
- scenario: Save a Boxes file in Chapter 19, open it in Chapter 32, and choose Add Page. With no existing page to copy, usePages uses DEFAULT_PAPER because Stoat supplies no firstPage option. The page is portrait instead of the 600 × 300 page documented by Stoat's PAGE_SIZE.
- evidence: read
- severity: low
- fix:
- size: line
- cause: omitted first-page size
- confidence: sure

## Reopening a session can fit the main canvas to a hidden page
- where: apps/guide-stoat/src/steps/32-editor/Stoat.tsx:155 (StoatEditor)
- scenario: Hide page 1 from the Order tab, leave page 2 visible, and reload after the session saves. On mount the main canvas fits page 1 from pages.placed, while useShownPages omits its paper and the scene hides its contents. The editor opens on a largely empty workspace even though it has a visible page to fit.
- evidence: read
- severity: low
- fix:
- size: line
- cause: initial fit uses page placement without visibility
- confidence: sure

## The main canvas cannot pan to valid pasteboard content created in the overview
- where: apps/guide-stoat/src/steps/32-editor/Stoat.tsx:162 (StoatEditor)
- scenario: Pan the overview beyond the pages, then draw a box on the pasteboard more than 200 world units past the page run. The overview has no viewBounds, and the document enables the pasteboard, so it can create and show that box. The main canvas cannot pan far enough to see or drag it because its viewBounds only include the page run plus the fixed margin.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pan bounds omit document content outside the page run
- confidence: sure

## A connection snaps to a clipped center and misses the visible box
- where: apps/guide-stoat/src/steps/32-editor/connect.ts:92 (connectAction.invoker.start.onEnd)
- scenario: On page 1, use the inspector to put the 120-unit-wide Start box at X = -75, leaving a visible 45-unit strip. Drag a connection from another box and release at page X = 5 on that strip at Start's center height. BOX_CENTERS can offer Start's center at X = -15 within its 24-pixel reach. The action picks only at the snapped point, which the page clip excludes, and creates no link even though the pointer was over the visible box. With snapping suspended the same drop works.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/19-snapping/centers.ts
- size: function
- cause: snap source and destination picker apply different clipping rules
- confidence: likely

## A connection started in the old document can commit to the newly opened one
- where: apps/guide-stoat/src/steps/32-editor/connect.ts:93 (connectAction.invoker.start.onEnd)
- scenario: Select a file in Open, start dragging a connection from Start before the file read finishes, then release over a box after Open installs the file. The connect gesture only draws an overlay, so it has no open scene journal to block the load. The action retains the scene object and old source ID, and Open replaces the contents of that same object. If the new file also contains Start, the old drag can create a link between nodes in the new file.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/commands.ts, apps/guide-stoat/src/steps/32-editor/Stoat.tsx
- size: design
- cause: document replacement leaves the connection gesture active
- confidence: likely

## Starter labels keep their old layout box when the parent box is resized
- where: apps/guide-stoat/src/steps/32-editor/document.ts:49 (label)
- scenario: Drag the right resize handle of Start to widen it while holding its left edge fixed. The label still lays out and centers its text in a 120 × 80 local rectangle. Resizing changes the parent's width, but frame composition preserves the label's width, so the text stays centered at the old position and wrapping still uses the old width.
- evidence: read
- severity: low
- fix:
- size: design
- cause: fixed text layout dimensions
- confidence: sure

## Files read

apps/guide-stoat/src/steps/32-editor/Stoat.tsx
apps/guide-stoat/src/steps/32-editor/arrange.ts
apps/guide-stoat/src/steps/32-editor/commands.ts
apps/guide-stoat/src/steps/32-editor/connect.ts
apps/guide-stoat/src/steps/32-editor/document.ts

<!-- done: 6 findings, files read: 5 -->
