## The close hint ignores existing endpoints that override click placement
- where: packages/path-tools/src/pen/penTrail.ts:30 (createPenTrail)
- scenario: With the default 8 px radius, draw an open draft with at least three anchors and its first anchor at (0, 0). With regular snapping off, hover at (6, 0) next to another path's open endpoint at (12, 0). The pen shows the close ring at (0, 0), but clicking lands on (12, 0) and joins the other path. The rubber band and close hint should reflect where that press lands.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penTargets.ts
- size: function
- cause: preview bypasses endpoint placement
- confidence: sure

## The pen keeps listening to pointer moves between compound subpaths
- where: packages/path-tools/src/pen/penTrail.ts:24 (createPenTrail)
- scenario: With auto-commit disabled, close a subpath and move the pointer before starting the next one. The closed outline is static and there is no active subpath, but the pointer subscription still requests a React render on every move. Following should stop until another subpath is started.
- evidence: read
- severity: low
- fix:
- size: line
- cause: subscription lifetime includes finished subpaths
- confidence: sure

## Visible endpoints on parallax layers fail the pen's hit test
- where: packages/path-tools/src/pen/penTargets.ts:39 (openEndNear)
- scenario: Put an open path on a parallax layer and pan or zoom until its endpoint at layer-world (100, 100) draws at camera-world (100, 50). Clicking the visible endpoint at (100, 50) makes the area query find the path in the layer's frame, but the final distance test compares the unprojected endpoint to the camera-world click. The pen starts a new path instead of picking up the visible endpoint. The hit test and subsequent placement need a consistent frame.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penContinuation.ts, packages/path-tools/src/pen/penJoin.ts, packages/path-tools/src/pen/penActions.ts
- size: design
- cause: layer-world and camera-world coordinates mixed
- confidence: sure

## A declined modifier-click cannot fall through to pen anchor placement
- where: packages/path-tools/src/pen/usePenTool.ts:170 (usePenTool)
- scenario: With one anchor in progress, hold Cmd on macOS or Ctrl elsewhere and click a second point. The finish action declines because there are fewer than two anchors. The placement binding forbids the held modifier, so the second anchor never lands. The harness and finish test simulate the intended fallback by manually making a separate unmodified click.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/testing/penHarness.ts, packages/path-tools/src/pen/usePenTool.finish.test.tsx
- size: line
- cause: fallback binding excludes the platform modifier
- confidence: sure

## Changing the pen's option defaults discards an active draft
- where: packages/path-tools/src/pen/usePenTool.ts:160 (usePenTool)
- scenario: Keep the pen active while drawing and update the consumer's autoCommitOnClose prop from true to false. The new tool options recreate the tool definition and its onDeactivate callback. The lifecycle treats the changed callback as a deactivation and resets the draft even though the active tool is still the pen. The next press should continue the draft under the new setting.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: deactivation callback identity depends on tool options
- confidence: sure

## Changing the close hit radius leaves the stationary close hint stale
- where: packages/path-tools/src/pen/usePenTool.ts:122 (usePenTool)
- scenario: Hover 10 px from the first anchor of a three-anchor draft with an 8 px close radius, then raise the closeHitRadius prop to 16 while keeping the pointer still. The next click uses 16 px and closes the draft, but the cursor and ring still show the result for 8 px until a pointer or scratch change triggers the trail.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pen/penTrail.ts
- size: function
- cause: option updates do not invalidate the cached close decision
- confidence: sure

## Starting a handle drag clears its first snap readout
- where: packages/path-tools/src/pen/penTrail.ts:27 (createPenTrail)
- scenario: After placing an anchor and moving the pointer enough to start a trail snap session, drag from the next anchor so that the threshold-crossing movement snaps the handle to a guide. The handle session publishes its marks, then trail.update ends the old trail session, which clears the shared mark store. The handle is snapped but its first readout is missing until another drag move. The trail session should end before the handle's first snap.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pen/penActions.ts
- size: function
- cause: previous snap session clears the new session's marks
- confidence: sure

## The pen harness cannot pick up paths it has just inserted
- where: packages/path-tools/src/pen/testing/penHarness.ts:91 (standInScene)
- scenario: Use setup to join a new draft onto an existing open path, then click the surviving path's open endpoint. The op target deletes the original path from scene but puts the replacement only in inserted. The next area hit and editable-path read cannot find the replacement, so the harness begins a new draft where the real scene would pick up the joined path. The ordinary insert.commit stand-in also records additions outside the readable scene.
- evidence: read
- severity: low
- fix:
- size: design
- cause: inserted paths are recorded outside the scene used by reads
- confidence: sure

## Files read

packages/path-tools/src/pen/penScratch.ts
packages/path-tools/src/pen/penTargets.ts
packages/path-tools/src/pen/penTrail.ts
packages/path-tools/src/pen/testing/penHarness.ts
packages/path-tools/src/pen/usePenTool.ts

<!-- done: 8 findings, files read: 5 -->
