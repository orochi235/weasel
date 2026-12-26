## The overview crops the page run after four ordinary pages
- where: apps/guide-stoat/src/steps/32-editor/Stoat.tsx:222 (StoatEditor)
- scenario: Add two default 600-unit pages to the two-page starter. The run is wider than 2400 units once page gaps are included. The 240-pixel overview's fit is floored at 0.1, so it crops the ends even without padding. The overview is supposed to show every page after the add.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: default fit zoom floor
- confidence: sure

## New and Open leave the overview zoomed and panned into the previous document
- where: apps/guide-stoat/src/steps/32-editor/Stoat.tsx:223 (StoatEditor)
- scenario: Zoom and pan the overview of the starter document so only one page is visible, then choose New. The replacement has the same page bounds, so the memoized run does not change and the overview never fits the new document. Open has the same behavior for a file with matching page bounds.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: document generation omitted from fit dependencies
- confidence: sure

## A blank document receives the editor package's default paper instead of Stoat's page size
- where: apps/guide-stoat/src/steps/32-editor/Stoat.tsx:152 (StoatEditor)
- scenario: Open a compatible unpaged Stoat document, which the editor supports with its no-pages fallback. Click Add page. With no page to copy, usePages uses its own portrait paper default instead of the 600-by-300 size declared for Add page in document.ts.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing firstPage option
- confidence: sure

## Reload fits the hidden first page and leaves the visible page off-screen
- where: apps/guide-stoat/src/steps/32-editor/Stoat.tsx:155 (StoatEditor)
- scenario: In Paint order, hide Page 1 and leave Page 2 visible, then reload after autosave. The startup fit uses placed[0] before filtering for visibility. The camera opens on the hidden page while the visible page is outside the main canvas. It should open on the first visible page.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: opening fit uses unfiltered page list
- confidence: sure

## Turning off Snap to other boxes still lets a connection snap to box centers
- where: apps/guide-stoat/src/steps/32-editor/connect.ts:76 (connectAction)
- scenario: Leave global Snap on, uncheck Snap to other boxes in View, and drag Start's connection handle within 24 screen pixels of Work's center. The connection still jumps to the center because it adds BOX_CENTERS to every connection request. The menu toggle should suppress box targets for this drag too.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/32-editor/Stoat.tsx
- size: function
- cause: connection adds a box source outside preference-controlled features
- confidence: sure

## The starter box labels keep their old layout after a resize
- where: apps/guide-stoat/src/steps/32-editor/document.ts:47 (label)
- scenario: Shrink Start from 120 by 80 to 60 by 40 using its lower-right resize handle. The label remains a 120-by-80 text node at the same top-left corner, so it centers the text at the resized box's lower-right corner. The label should fill and center within the resized box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/Stoat.tsx, apps/guide-stoat/src/steps/32-editor/BoxInsert.tsx, apps/guide-stoat/src/steps/27-clipboard/edits.ts
- size: design
- cause: label size stored independently of box size
- confidence: sure

## New and Open keep the previous document's ruler guides active
- where: apps/guide-stoat/src/steps/32-editor/Stoat.tsx:229 (StoatEditor)
- scenario: Turn rulers on, drag out a guide, and choose New or open a different file. The guide still draws and affects snapping because the handler only refits the view and the in-memory ruler guide store survives. Its undo entry was cleared with the old document.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/23-containers/rulers.ts
- size: function
- cause: document replacement leaves guide store intact
- confidence: sure

## Files read

apps/guide-stoat/src/steps/32-editor/Stoat.tsx
apps/guide-stoat/src/steps/32-editor/arrange.ts
apps/guide-stoat/src/steps/32-editor/commands.ts
apps/guide-stoat/src/steps/32-editor/connect.ts
apps/guide-stoat/src/steps/32-editor/document.ts

<!-- done: 7 findings, files read: 5 -->
