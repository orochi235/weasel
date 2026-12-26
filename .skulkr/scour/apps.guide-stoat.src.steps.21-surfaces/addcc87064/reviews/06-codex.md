## Editing the last drawn box can move it out of its original group
- where: apps/guide-stoat/src/steps/21-surfaces/BoxInsert.tsx:39 (BoxInsert)
- scenario: Draw a box inside an entered group, leave that group, then edit the draw's label or stroke in the Last Operation panel. The insert replay passes the original parent in `ends.parent`, but Stoat resolves the current insertion site and recreates the box at the root. Replay should keep the original parent, or refuse if it no longer admits insertion.
- evidence: read
- severity: medium
- size: function
- cause: ignored replay parent
- confidence: sure

## Adjusting a drawn box's label or width can repaint it
- where: apps/guide-stoat/src/steps/21-surfaces/BoxInsert.tsx:51 (BoxInsert)
- scenario: Draw a box with the default colors, change New boxes → Fill in Preferences, then edit the last draw's label. Preferences changes leave the draw as the last history entry, and replay reads the new fill and stroke preferences. The label edit should preserve the original box's colors, while subsequent draws use the new preferences.
- evidence: read
- severity: medium
- size: design
- cause: replay reads live creation defaults
- confidence: sure

## A connect drag can commit from a source that disappeared
- where: apps/guide-stoat/src/steps/21-surfaces/connect.ts:48 (connectAction)
- scenario: Start Open for a saved Stoat document, then start dragging a connection before its asynchronous read finishes. If the loaded document removed the source or reused its ID, releasing over a box in the loaded scene still writes a link using the old source ID and center. The gesture belongs to the replaced source and should have no overlay or commit once its incarnation changes.
- evidence: read
- severity: medium
- size: function
- cause: source center captured without an incarnation check
- confidence: likely

## A source moved during a connect drag leaves the new link at the old position
- where: apps/guide-stoat/src/steps/21-surfaces/connect.ts:79 (connectAction)
- scenario: Start a connection from Work and invoke Move group through the Arrange menu while the connection is in flight. The overlay and final link still start at Work's press-time center, even though its current center moved 40 units. Both should use the current center of the surviving source.
- evidence: read
- severity: low
- size: function
- cause: frozen source position during drag
- confidence: likely

## The opening fit can use the canvas width from before the sidebar settles
- where: apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx:190 (StoatEditor)
- scenario: Mount in a frame whose body width is just above 405px with classic scrollbars. Before the sidebar chrome is measured, a 240px overview plus 1px border appears to fit beside the 160px canvas and 4px seam. Adding the reserved scrollbar gutter stacks the sidebar and widens the canvas. The one-time opening fit can run on the narrow side-by-side layout and leaves the page off-center in the final stacked layout.
- evidence: read
- severity: low
- size: function
- cause: opening fit ignores sidebar measurement readiness
- confidence: likely

## A box drag along a single grid line commits a zero-area box
- where: apps/guide-stoat/src/steps/21-surfaces/BoxInsert.tsx:38 (BoxInsert)
- scenario: With grid snapping on, draw horizontally along one grid row so the start and end snap to the same Y. The custom dep inserts a box and label with zero height, selects the box and records a draw even though there was no rectangle to draw. The kit's insert dep refuses drags with no drawable area, preserving the previous selection and history.
- evidence: read
- severity: medium
- size: line
- cause: missing drawable extent check in the custom insert dep
- confidence: sure

## The last-operation panel covers the Arrange key hints on a narrow canvas
- where: apps/guide-stoat/src/steps/21-surfaces/Stoat.css:171 (.stoat-last-operation)
- scenario: Draw a box when the sidebar leaves approximately 220px for the canvas, then press A to open Arrange without running any of its commands. The last-operation panel is still open and its capped width spans the canvas between the two 4px margins. It paints over the key hints anchored at the same bottom edge. Both should be readable when open.
- evidence: read
- severity: low
- size: design
- cause: independently positioned overlays share the same space
- confidence: sure

## Files read

apps/guide-stoat/src/steps/21-surfaces/BoxInsert.tsx
apps/guide-stoat/src/steps/21-surfaces/Preferences.tsx
apps/guide-stoat/src/steps/21-surfaces/Stoat.css
apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx
apps/guide-stoat/src/steps/21-surfaces/centers.ts
apps/guide-stoat/src/steps/21-surfaces/connect.ts
apps/guide-stoat/src/steps/21-surfaces/menus.ts
apps/guide-stoat/src/steps/21-surfaces/prefs.ts
apps/guide-stoat/src/steps/21-surfaces/preset.ts
apps/guide-stoat/src/steps/21-surfaces/properties.ts
apps/guide-stoat/src/steps/21-surfaces/rulers.ts
apps/guide-stoat/src/steps/21-surfaces/sideFit.ts
apps/guide-stoat/src/steps/21-surfaces/tools.ts

<!-- done: 7 findings, files read: 13 -->
