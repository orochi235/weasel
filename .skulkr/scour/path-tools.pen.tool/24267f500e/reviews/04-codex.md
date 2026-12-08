## Changing the pen's close behavior discards the active draft
- where: packages/path-tools/src/pen/usePenTool.ts:160 (usePenTool)
- scenario: Start a path, then rerender the host with a different `autoCommitOnClose` prop while Pen still holds the active slot. The changed option schema recreates `onDeactivate`. The registry lifecycle compares hook identities and calls the old callback, which resets the same scratch the new tool uses. The draft should survive a settings change.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lifecycle callback identity depends on option schema
- confidence: sure

## A finish chord with fewer than two anchors never falls through to placement
- where: packages/path-tools/src/pen/usePenTool.ts:170 (usePenTool)
- scenario: Place one anchor, then Cmd-click on macOS or Ctrl-click elsewhere to place the second. `pen.finishOpen` declines as designed, but the placement binding rejects the still-held modifier. The click leaves one anchor instead of adding the second as the action and its tests expect.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/testing/penHarness.ts
- size: line
- cause: fallback binding excludes the finish modifier
- confidence: sure

## Coincident endpoints pick up the path behind the visible path
- where: packages/path-tools/src/pen/penTargets.ts:62 (pathsNear)
- scenario: Put two editable open paths with the same end point on top of one another and press that point with an idle pen. The standard area dep returns hits back-to-front through `hitTestRect` and `pickWalk`. The pen passes that order into `nearestPathAnchor`, which retains the first match on a tie. It picks up the lower path while the visible top path should win. The harness supplies front-to-back hits and masks this difference.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/testing/penHarness.ts
- size: line
- cause: area result order passed through as endpoint tie priority
- confidence: sure

## The close hint ignores the endpoint that will receive the click
- where: packages/path-tools/src/pen/penTrail.ts:30 (createPenTrail)
- scenario: At scale 1 with an 8 px close radius and grid snapping off, draw at least three anchors starting at (0, 0). Put another open path's endpoint at (14, 0), and hover at (7, 0). The close ring and pointer cursor appear. Clicking there resolves the existing endpoint first in `placeAt`, so the close check uses (14, 0) and the pen joins the other path when the standard join deps are present. The preview should use the same endpoint precedence as the click.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penTargets.ts
- size: function
- cause: preview uses point snapping alone while placement also resolves open ends
- confidence: sure

## Starting a handle drag clears its first snap guide
- where: packages/path-tools/src/pen/penTrail.ts:27 (createPenTrail)
- scenario: Place an anchor, move to a position where the rubber band snaps, then press and drag until the handle first crosses the drag threshold at another snap target. The handle action paints its snap marks with `handle.to(ctx)` before updating the trail. The trail stops its old session, whose `end` clears the same store, so the snapped handle has no guide until the next move. End the trailing session before the handle first publishes its guide.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pen/penActions.ts
- size: line
- cause: previous snap session clears the shared marks after the new session writes them
- confidence: sure

## An endpoint exactly at the declared hit radius can be skipped
- where: packages/path-tools/src/pen/penTargets.ts:60 (pathsNear)
- scenario: At 1× zoom with radius 8, press (0, 0) beside the open path `M 8 0 L 24 0`. Its first endpoint is exactly eight screen pixels away and qualifies under `nearestPathAnchor`'s inclusive distance check. The query rect ends at x=8 and the standard region query rejects the path bounds for merely touching that edge, so the pen starts a new path instead of continuing this one.
- evidence: read
- severity: low
- fix:
- size: line
- cause: strict bounds intersection precedes inclusive endpoint distance check
- confidence: sure

## The close hint keeps using the previous view's zoom after crossing into another view
- where: packages/path-tools/src/pen/penTrail.ts:34 (createPenTrail)
- scenario: Draw three anchors in a 1× view, then move to an adjacent interactive 4× view of the same world and hover four world units from the first anchor. The pointer store supplies the new view id and world point, but the trail still reads the last action's 1× view dep and shows the 8 px close hint. A click uses the 4× view dep and places an anchor 16 screen pixels from the first. The hint should reflect the view under the pointer.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penActions.ts, packages/routing/src/ambient/PointerContext.tsx, packages/core/src/canvas/SceneCanvas/PointerProviderIfRoot.tsx
- size: design
- cause: pointer position updates independently from the retained action view
- confidence: sure

## The close hint stays stale when the hit radius changes under a stationary pointer
- where: packages/path-tools/src/pen/usePenTool.ts:129 (usePenTool)
- scenario: Hover six screen pixels from the first anchor of a three-anchor draft with `closeHitRadius` set to 8, then rerender the host with the radius set to 4. The hint stays active because only pointer or action events refresh the trail. Clicking at the same position reads the new radius and places another anchor. The hint should update when the radius changes.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pen/penTrail.ts
- size: function
- cause: changing the radius updates its ref without recomputing the cached hint
- confidence: sure

## The harness cannot continue a path it just committed
- where: packages/path-tools/src/pen/testing/penHarness.ts:134 (setup)
- scenario: Call `setup()`, click (0, 0) and (50, 0), press Enter, then click (50, 0) again. The normal insert dep puts the open path in the scene, so the next press picks up its endpoint. The harness's commit records the path only on the adapter, while its area and edit deps read a separate record seeded only from `paths`. The press starts a fresh draft. The op-based insert similarly records its node only in `inserted`.
- evidence: read
- severity: low
- fix:
- size: function
- cause: insertion and picking stand-ins do not share scene state
- confidence: sure

## The harness keeps deleted or edited paths as snap targets
- where: packages/path-tools/src/pen/testing/penHarness.ts:142 (setup)
- scenario: Seed an open path and supply a snap source that reads scene anchors. Join the seeded path into a newly drawn path, then start another draft. The op deletes the old path from the record consulted by the edit and area deps, but a new snap session still traverses the separate scene that contains the deleted path. After an endpoint edit, that scene similarly offers the original geometry.
- evidence: read
- severity: low
- fix:
- size: function
- cause: snap dep reads a scene populated once at setup
- confidence: sure

## Files read

packages/path-tools/src/pen/penScratch.ts
packages/path-tools/src/pen/penTargets.ts
packages/path-tools/src/pen/penTrail.ts
packages/path-tools/src/pen/testing/penHarness.ts
packages/path-tools/src/pen/usePenTool.ts

<!-- done: 10 findings, files read: 5 -->
