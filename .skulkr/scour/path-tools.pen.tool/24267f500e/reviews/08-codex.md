## A short last edge prevents closing an otherwise valid contour
- where: packages/path-tools/src/pen/penTargets.ts:47 (closableFirst)
- scenario: At 1× with the default 8 px radius, place anchors at (0,0), (100,100), and (0,5). Clicking exactly on (0,0) then appends a fourth anchor because the last anchor is within the hit radius. It should close the triangle with its nonzero 5 px closing edge.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: hit tolerance used as a zero-length test
- confidence: sure

## A snapped close previews a different endpoint from the committed edge
- where: packages/path-tools/src/pen/penTargets.ts:37 (placeAt)
- scenario: With three anchors and the last well away from the first, move outside the raw close zone to a point that snaps a few pixels from the first anchor. The close hint appears, but the rubber band ends at that nearby snapped point. Clicking closes the contour at the first anchor itself, so the edge jumps. Both close branches should return the first anchor as the landing point.
- evidence: read
- severity: low
- fix:
- size: line
- cause: snapped coordinates returned for a closing placement
- confidence: sure

## The close cursor stays active while the finish-open shortcut is held
- where: packages/path-tools/src/pen/penTrail.ts:33 (createPenTrail)
- scenario: Draw three anchors, hover the first until the close cursor appears, then hold Command on macOS or Ctrl on Windows or Linux. The trail still predicts a close and shows the close cursor. Clicking runs the more specific finish-open binding and commits an open contour. The trail should stop advertising closure while that binding would handle the click.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pen/usePenTool.ts
- size: function
- cause: hover predicts anchor placement without checking the finish binding
- confidence: sure

## Files read
packages/path-tools/src/pen/penScratch.ts
packages/path-tools/src/pen/penTargets.ts
packages/path-tools/src/pen/penTrail.ts
packages/path-tools/src/pen/testing/penHarness.ts
packages/path-tools/src/pen/usePenTool.ts

<!-- done: 3 findings, files read: 5 -->
