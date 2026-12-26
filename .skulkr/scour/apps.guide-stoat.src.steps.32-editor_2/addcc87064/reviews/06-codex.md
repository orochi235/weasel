## Pinching out after fitting a large page zooms in

- where: apps/guide-stoat/src/steps/32-editor/commands.ts:16 (VIEWPORT)
- scenario: Open a Stoat document with a page wide enough to fit below 25%, such as a 4,000-unit-wide page. Bringing two fingers closer should leave the scale alone at that limit, as the Zoom out command does. The pinch action passes the reduced scale through zoomAt's 25% minimum, jumping up to 25% and cutting off more of the page.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/defaults/touchZoom.ts
- size: function
- cause: pinch applies a two-sided clamp to an already out-of-range view
- confidence: sure

## The main camera cannot recover boxes beyond the page margin

- where: apps/guide-stoat/src/steps/32-editor/Stoat.tsx:162 (StoatEditor)
- scenario: Repeatedly run Arrange → Move group on the starter group. The command adds 40 to its y coordinate each time. Once the group's boxes are entirely below world y=500, the main camera's lower pan bound, they disappear and panning at normal or higher zoom cannot reach them. A persisted document can open in the same state. The camera should let the user reach this editable content.
- evidence: read
- severity: medium
- size: function
- cause: camera bounds use only the page run and a fixed margin
- confidence: sure

## Snap to other boxes leaves connection snapping to boxes enabled

- where: apps/guide-stoat/src/steps/32-editor/connect.ts:76 (connectAction)
- scenario: Turn off View → Snap to other boxes while leaving snapping on, then drag a connection from Start toward Work. Work's center still pulls the line and a release outside the box can still connect to it. The preference removes the alignment preset, but the connect drag unconditionally adds BOX_CENTERS.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/32-editor/Stoat.tsx
- size: function
- cause: connection-specific snap source bypasses the preference
- confidence: sure

## A connection drag can commit into a replacement document

- where: apps/guide-stoat/src/steps/32-editor/connect.ts:93 (connectAction)
- scenario: Start a connection from Start, press Alt+N while holding the pointer, and release over Work in the new document. The Connect handle survives the in-place load and uses the old source id with a fresh pick. New reuses the Start id, so the fresh document can get a link and an undo entry from a drag begun on the previous document.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/commands.ts, apps/guide-stoat/src/steps/32-editor/Stoat.tsx
- size: function
- cause: document replacement leaves canvas gestures in flight
- confidence: likely

## New retains selection from the previous document

- where: apps/guide-stoat/src/steps/32-editor/document.ts:119 (loadFirstDocument)
- scenario: Select Start and choose New. The starter box in the new document appears selected, and Delete immediately deletes it. A freshly created Stoat scene opens with no selection. loadState keeps legal selection ids, and the old and new Start boxes share an id.
- evidence: read
- severity: low
- size: line
- cause: document replacement preserves selection by reused node id
- confidence: sure

## The first page added to a pageless Stoat file uses Letter dimensions

- where: apps/guide-stoat/src/steps/32-editor/Stoat.tsx:152 (StoatEditor)
- scenario: Open a pageless file exported by Chapter 11 and click + in the page strip. The first page is 816 by 1056 instead of Stoat's declared 600 by 300 Add page default. usePages falls back to Letter when there is no preceding page to copy and no firstPage option.
- evidence: read
- severity: low
- size: line
- cause: Stoat omits the frame's first-page size option
- confidence: sure

## Files read

apps/guide-stoat/src/steps/32-editor/Stoat.tsx
apps/guide-stoat/src/steps/32-editor/arrange.ts
apps/guide-stoat/src/steps/32-editor/commands.ts
apps/guide-stoat/src/steps/32-editor/connect.ts
apps/guide-stoat/src/steps/32-editor/document.ts

<!-- done: 6 findings, files read: 5 -->
