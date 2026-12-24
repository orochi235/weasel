## A nearby last anchor blocks closing a subpath with distinct endpoints
- where: packages/path-tools/src/pen/penTargets.ts:43 (closableFirst)
- scenario: At 1× zoom with the default 8 px radius, click (0,0), (100,0), and (0,5), then click (0,0) to close the triangle. The pen appends a fourth anchor and leaves the path open. The distinct last anchor should connect to the first with a 5 px closing segment.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: close hit radius used as endpoint equality
- confidence: sure

## A snap-assisted close previews a segment to a point the pen will never place
- where: packages/path-tools/src/pen/penTargets.ts:36 (placeAt)
- scenario: With the first anchor at (0,0), a closable draft, and an 8 px radius at 1× zoom, move the pointer outside the close zone to a grid snap at (5,0). The placement sets closes but returns (5,0), so the trail draws to (5,0) while the click closes the path directly to (0,0).
- evidence: read
- severity: low
- fix:
- size: line
- cause: snap-assisted closure returns the snap coordinates
- confidence: sure

## The pen's close hint can stay stale after a live kit setting change
- where: packages/path-tools/src/pen/usePenTool.ts:150 (usePenTool)
- scenario: Hold the pointer 10 px from the first anchor of a closable draft and change targets.penCloseHitPx from 8 to 12 through KitSettingsProvider. The hook only consumes the stable settings store, so the setting update does not schedule a render for it. Even if the parent renders in the same commit, the render reads the old store value before the provider stages the update. The cursor and rubber band can still indicate an ordinary placement while the next press closes the path.
- evidence: read
- severity: low
- fix:
- size: line
- cause: close radius refresh depends on an unsubscribed store read
- confidence: sure

## The pen harness reports zero displacement for moving drags
- where: packages/path-tools/src/pen/testing/penHarness.ts:189 (setup)
- scenario: Drive a harness drag from (10,20) to (40,50). Its release reports drag.current at (40,50) and a zero drag.delta, whereas the dispatcher calculates (30,30). A pen action that uses the declared drag displacement would see different input in harness tests and on canvas.
- evidence: read
- severity: low
- fix:
- size: line
- cause: constant drag delta in the synthetic invocation
- confidence: sure

## Files read

packages/path-tools/src/pen/penScratch.ts
packages/path-tools/src/pen/penTargets.ts
packages/path-tools/src/pen/penTrail.ts
packages/path-tools/src/pen/testing/penHarness.ts
packages/path-tools/src/pen/usePenTool.ts

<!-- done: 4 findings, files read: 5 -->
