## The overview bypasses the main canvas's minimum resize size
- where: apps/guide-stoat/src/steps/30-kit/Stoat.tsx:241 (StoatEditor)
- scenario: Select Start and drag its resize handle inward on the overview. It edits the same box without the 60-by-40 clamp passed to the main canvas, so the minimum depends on which view the user edits in.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing selectTool options on the overview
- confidence: sure

## Hidden boxes still attract connection drags
- where: apps/guide-stoat/src/steps/30-kit/centers.ts:16 (BOX_CENTERS.collect)
- scenario: Hide Work using the tree, then drag Start's connector near Work's former center. Render order still lists Work and the drawn-box read still computes its geometry, so the drag can display a center snap where the release picker cannot find a target. Hidden boxes and boxes under hidden containers should offer no center.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: render-order traversal without effective visibility filtering
- confidence: sure

## Hiding a page in the tree leaves its paper visible
- where: apps/guide-stoat/src/steps/30-kit/Stoat.tsx:103 (StoatEditor)
- scenario: Uncheck page-2 in the tree. Later disappears with its parent, but both canvases still draw page 2's white sheet because usePlacedPages lists hidden page nodes and the paper renderer draws every entry. The page's visibility control should hide the sheet as well as its contents.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: paper rendering bypasses scene visibility
- confidence: sure

## Resizing a labeled box leaves its text at the old center
- where: apps/guide-stoat/src/steps/30-kit/document.ts:42 (label)
- scenario: Drag Start's bottom-right resize handle outward. The box grows, but the 120-by-80 child text frame stays at its original size and the resize action holds unwritten children in place. The label stays centered in its original rectangle rather than in the displayed box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/30-kit/edits.ts
- size: design
- cause: label uses a fixed child pose instead of tracking box bounds
- confidence: sure

## A non-box hit can block a connection to a box underneath
- where: apps/guide-stoat/src/steps/30-kit/connect.ts:58 (boxAt)
- scenario: Paste an image over the center of Work, leaving part of Work visible, then drag Start's connector to Work's center snap. The snap offers Work, but the release takes the higher image hit and rejects it, even though Work is the topmost box at that point.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: role filter applied after choosing the top hit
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
