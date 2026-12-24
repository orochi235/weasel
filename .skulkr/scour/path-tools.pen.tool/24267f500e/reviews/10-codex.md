## A nearby last anchor prevents a valid subpath from closing
- where: packages/path-tools/src/pen/penTargets.ts:47 (closableFirst)
- scenario: At 1× with the default 8 px radius, place anchors at (0, 0), (30, 0), and (0, 6), then click (0, 0). The pen appends an open anchor instead of closing the triangle. Its closing edge would have been six pixels long.
- evidence: read
- severity: medium
- size: line
- cause: The zero-length edge guard uses the full pointer hit radius.
- confidence: sure

## A snap-assisted close previews the wrong endpoint and incoming curve
- where: packages/path-tools/src/pen/penTargets.ts:37 (placeAt)
- scenario: With three anchors placed and the first anchor carrying an in-handle, hover where a snap target outside the raw close zone moves the pointer inside it, a few pixels off the first anchor. The close hint activates, but the rubber band ends at the snap target and ignores the first anchor’s in-handle. Clicking closes exactly onto the first anchor through that handle.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pen/penPreviewLayer.ts
- size: function
- cause: The snapped close branch retains the snapped point, and the rubber band models every landing as a new anchor with no in-handle.
- confidence: sure

## The pen harness can overwrite a preexisting path when inserting
- where: packages/path-tools/src/pen/testing/penHarness.ts:24 (makeAdapter)
- scenario: Seed setup with an existing path keyed `o1`, draw a separate path away from its endpoints, and press Enter. The first insert generates `o1` and replaces the existing path in the harness scene and snap scene. A subsequent test gesture can no longer pick up the original.
- evidence: read
- severity: low
- size: function
- cause: The fake id allocator is unaware of the seeded scene ids.
- confidence: sure

## Point snapping uses the primary camera inside a secondary view
- where: packages/path-tools/src/pen/penTrail.ts:36 (createPenTrail)
- scenario: Draw in a secondary SceneCanvas view zoomed to 4× while the primary view is at 1×. With an 8 px snap reach, a candidate four world units away is 16 px away in the secondary view, yet the pen can snap to it. Its endpoint and close hit tests already use the secondary view's scale.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penActions.ts, packages/core/src/domains/snap/pointSnap.ts
- size: design
- cause: The point snap request carries no view id, so the production snap dep uses the primary camera. A trail session also has no view id in its reuse key.
- confidence: sure

## A live kit reach change leaves the close hint stale
- where: packages/path-tools/src/pen/usePenTool.ts:150 (usePenTool)
- scenario: With a draft active, park the pointer 12 px from the first anchor and update the mounted KitSettingsProvider from an 8 px to a 20 px pen close reach. With no pointer or modifier event, the rubber band, hint and cursor retain the old decision even though the next press reads the new setting and closes.
- evidence: read
- severity: low
- size: line
- cause: The refresh effect derives its dependency from a stable store's unsubscribed read. The provider stages the new value after render.
- confidence: sure

## Files read
packages/path-tools/src/pen/penScratch.ts
packages/path-tools/src/pen/penTargets.ts
packages/path-tools/src/pen/penTrail.ts
packages/path-tools/src/pen/testing/penHarness.ts
packages/path-tools/src/pen/usePenTool.ts

<!-- done: 5 findings, files read: 5 -->
