## A short final edge can prevent a subpath from closing
- where: packages/path-tools/src/pen/penTargets.ts:47 (closableFirst)
- scenario: At 1× with the default 8 px radius, click (0,0), (100,0), and (0,6), then click exactly (0,0). The third click can place an anchor because there were only two anchors before it. The final click appends another anchor instead of closing, because the third anchor is inside the first anchor's hit zone even though the closing edge has nonzero length.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: hit radius doubles as coincidence test
- confidence: sure

## Harness insertion can overwrite a seeded path
- where: packages/path-tools/src/pen/testing/penHarness.ts:28 (makeAdapter)
- scenario: Call setup with an existing path keyed by o1, then draw and finish an unrelated path. The first generated ID is o1, so the harness commit wrapper replaces the seeded path in both the scene record and the snap scene. Subsequent clicks exercise the replacement where the fixture expected both paths to remain.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: generated IDs ignore seeded IDs
- confidence: sure

## Close hint can keep using the old radius after a live settings change
- where: packages/path-tools/src/pen/usePenTool.ts:150 (usePenTool)
- scenario: With a stationary pointer 12 px from a closable first anchor and no explicit radius override, change the provider's pen close reach from 8 to 20 px. The hook only consumes the stable kit settings store, so the change alone does not refresh the trail. The hint stays cold until another update, while a press reads 20 px from the store and closes the path.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: close hint refresh has no settings subscription
- confidence: sure

## Newly inserted paths rank behind the seeded paths in the harness
- where: packages/path-tools/src/pen/testing/penHarness.ts:80 (standInScene)
- scenario: Seed an open path starting at (0,0). Draw and finish a new path ending at (0,0) through a test dep that suppresses endpoint lookup while drawing, then restore lookup and pick up an endpoint at (0,0). The new ID was appended to the record, whose keys the stand-in reverses before penTargets reverses the hit list again. The seeded path wins the tie even though the new path belongs in front. The same ordering can be exercised directly by calling the harness insert dep to seed the new path.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: one record order serves both seeded and inserted paths
- confidence: likely

## Files read
packages/path-tools/src/pen/penScratch.ts
packages/path-tools/src/pen/penTargets.ts
packages/path-tools/src/pen/penTrail.ts
packages/path-tools/src/pen/testing/penHarness.ts
packages/path-tools/src/pen/usePenTool.ts
<!-- done: 4 findings, files read: 5 -->
