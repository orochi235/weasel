## Toolbar zoom bypasses the main canvas's pan bounds
- where: apps/guide-stoat/src/steps/32-editor/commands.ts:56 (useCommands)
- scenario: On the stock document, click Zoom out repeatedly from the initial first-page fit. At 25%, the 560 × 320 canvas shows 2240 × 1280 world units, wider and taller than the page run plus its margins. The toolbar leaves that view anchored around the first page, while a canvas-originated view write clamps it to the center of the allowed bounds. The next pan can jump to that center even when the user barely moves the pointer.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/Stoat.tsx
- size: function
- cause: controlled view writes bypass canvas clamping
- confidence: sure

## The overview clips the page run once it grows past the minimum fit scale
- where: apps/guide-stoat/src/steps/32-editor/Stoat.tsx:222 (StoatEditor)
- scenario: Add three pages to the stock two-page document. Even without gutters the five 600-unit pages need a scale of at most 0.08 to fit the 240-pixel overview. The default minimum fit scale is 0.1, so the automatic fit crops the page run instead of showing all five pages.
- evidence: read
- severity: medium
- size: line
- cause: default minimum scale limits overview fit
- confidence: sure

## The main canvas can strand boxes placed on the pasteboard from the overview
- where: apps/guide-stoat/src/steps/32-editor/Stoat.tsx:162 (StoatEditor)
- scenario: Pan the overview well past the rightmost page, then use the shared Box tool to draw a box there. The insert dep places it at the scene root on the pasteboard, and the overview can still show it. The main canvas's pan bounds are computed solely from the pages, so the main canvas cannot pan to the box even after saving and reopening the document.
- evidence: read
- severity: medium
- size: function
- cause: pan bounds omit pasteboard content
- confidence: sure

## Opening a document with the same page extents can leave the overview pointed off the document
- where: apps/guide-stoat/src/steps/32-editor/Stoat.tsx:221 (StoatEditor)
- scenario: Save the stock document, pan the overview away from its pages, then reopen the saved file or choose New. The main canvas refits on the document change, but the overview stays panned away because the replacement has the same numeric bounds and therefore the same memoized run object.
- evidence: read
- severity: low
- size: line
- cause: overview fit ignores document replacement
- confidence: sure

## A center snap can connect to a different box from the one whose center it marks
- where: apps/guide-stoat/src/steps/32-editor/connect.ts:92 (connectAction)
- scenario: Partially overlap two boxes so the front box covers the back box's center while leaving part of the back box exposed. Drag a connector over the exposed part, within center-snap reach of the back box but outside reach of the front box's center. The line snaps to and marks the back box's center. On release the action picks again at that coordinate, hits the front box, and creates a link to it. The committed endpoint should agree with the indicated snap target.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/19-snapping/centers.ts
- size: design
- cause: snap target identity discarded before drop pick
- confidence: sure

## Releasing a connection after undoing its source creates an invisible link
- where: apps/guide-stoat/src/steps/32-editor/connect.ts:93 (connectAction)
- scenario: Draw a box, start a connection from its handle, and while holding the pointer use the History panel with a second pointer to jump to before the insertion. Release the connection over Start. The action still holds the deleted source id, so it writes a Connect entry whose derived path has a missing endpoint and draws nothing. The drag should cancel when its source disappears.
- evidence: read
- severity: low
- size: function
- cause: connection source only validated at start
- confidence: likely

## New carries the old document's selection onto replacement nodes
- where: apps/guide-stoat/src/steps/32-editor/document.ts:119 (loadFirstDocument)
- scenario: Select Start in the current document, then invoke New with Alt+N. The fresh document reuses Start's id, and loadState keeps selected ids that are still legal. The replacement Start therefore remains selected and a subsequent Delete can remove it without the user selecting anything in the new document.
- evidence: read
- severity: medium
- size: line
- cause: document replacement retains legal selection ids
- confidence: sure

## Add Page uses the frame's portrait paper size in a page-less Stoat document
- where: apps/guide-stoat/src/steps/32-editor/Stoat.tsx:152 (StoatEditor)
- scenario: Open a page-less Stoat file saved in Chapter 11, then click Add Page. There is no existing page to copy, and Stoat leaves the frame's firstPage option unset, so the new page uses the frame's portrait paper size instead of Stoat's declared 600 × 300 default.
- evidence: read
- severity: low
- size: line
- cause: app's first-page size omitted from usePages
- confidence: sure

## Files read

apps/guide-stoat/src/steps/32-editor/Stoat.tsx
apps/guide-stoat/src/steps/32-editor/arrange.ts
apps/guide-stoat/src/steps/32-editor/commands.ts
apps/guide-stoat/src/steps/32-editor/connect.ts
apps/guide-stoat/src/steps/32-editor/document.ts

<!-- done: 8 findings, files read: 5 -->
