## Holding Shift leaves a connection drag unconstrained
- where: apps/guide-stoat/src/steps/30-kit/connect.ts:69 (connectAction)
- scenario: Select a box and drag its connection handle diagonally across empty paper with Shift held. The action advertises the Shift Constrain role and passes it to the snap session, but the point request supplies no constraint. The snap solver leaves the endpoint free on both axes instead of constraining the line.
- evidence: read
- severity: low
- size: line
- cause: missing point constraint
- confidence: sure

## Adding a fourth page clips the end pages in the overview
- where: apps/guide-stoat/src/steps/30-kit/Stoat.tsx:167 (StoatEditor)
- scenario: Choose Add page twice in the opening two-page document. Four 600-unit pages plus three 40-unit gaps span 2,520 units. The fit helper bottoms out at 10%, so the centered run occupies 252 pixels in a 240-pixel canvas and clips both ends. The overview should fit the whole run on each addition.
- evidence: read
- severity: medium
- size: line
- cause: interactive zoom floor used for overview fitting
- confidence: sure

## A connection can commit after its source becomes locked
- where: apps/guide-stoat/src/steps/30-kit/connect.ts:83 (connectAction.onEnd)
- scenario: Open Paint order, start dragging a selected box's connection handle, then lock the source box in Paint order with a second pointer before dropping on an unlocked box. The release checks the target with the current picker but uses the captured source ID without checking whether it is still eligible. It can add a link from a box whose lock has already removed its selection and handle.
- evidence: read
- severity: low
- size: function
- cause: source eligibility validated only at drag start
- confidence: likely

## Files read

apps/guide-stoat/src/steps/30-kit/Stoat.tsx
apps/guide-stoat/src/steps/30-kit/StoatMenuBar.tsx
apps/guide-stoat/src/steps/30-kit/connect.ts

<!-- done: 3 findings, files read: 3 -->
