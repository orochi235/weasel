## Updating pen options discards an in-progress path
- where: packages/path-tools/src/pen/usePenTool.ts:160 (usePenTool)
- scenario: Place two anchors with the pen active, then rerender the host with autoCommitOnClose flipped. The new toolOptions rebuilds the tool and its inline onDeactivate. useToolLifecycle treats the changed callback identity as a replacement and runs the previous callback, wiping the draft even though the pen is still active.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lifecycle callback recreated on option changes
- confidence: sure

## The pen previews a different anchor from the one it places near an open endpoint
- where: packages/path-tools/src/pen/penTrail.ts:30 (createPenTrail)
- scenario: With the default 8 px radius, no snapping, and a draft that started far away, move to (95, 0) beside an existing open path ending at (100, 0) in a 1× view. The rubber band ends at (95, 0), but clicking without moving places at (100, 0) and can join the paths. The preview should show the endpoint the click will use. The same disagreement can light the close hint when the raw pointer is inside the close radius but the chosen endpoint is outside it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: trail bypasses endpoint targeting
- confidence: sure

## Mod-click cannot fall through to anchor placement
- where: packages/path-tools/src/pen/usePenTool.ts:170 (usePenTool)
- scenario: With one anchor placed, Cmd-click on macOS or Ctrl-click elsewhere. pen.finishOpen declines because there are fewer than two anchors, but the placement binding forbids Meta and Ctrl, so the same click cannot place the second anchor. The existing test simulates the promised fallback by issuing a new unmodified click.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/usePenTool.finish.test.tsx
- size: line
- cause: strict modifier spec excludes the fallback event
- confidence: sure

## Equidistant endpoints favor the path behind
- where: packages/path-tools/src/pen/penTargets.ts:61 (pathsNear)
- scenario: Leave two open paths with coincident end anchors, then click the shared endpoint with the pen idle. The built-in area dep returns the rear path first through hitTestRect and pickWalk. nearestPathAnchor keeps the first tie, so the next anchor extends the rear path instead of the front path. The harness supplies front-to-back order, hiding the reversal.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/testing/penHarness.ts
- size: line
- cause: area hits consumed in reverse stacking order
- confidence: sure

## Endpoint tests compare parallax paths in the wrong coordinate frame
- where: packages/path-tools/src/pen/penTargets.ts:39 (openEndNear)
- scenario: In a 2× camera at the origin, use a parallax layer with zoom tracking set to zero, and put an open path endpoint at layer (100, 100). Clicking its visible end at camera world (50, 50) finds the node in the area query, which reprojects by layer, but nearestPathAnchor tests (100, 100) against (50, 50) and rejects it. The canvas already reprojects editable paths for anchor affordance hits.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penActions.ts, packages/path-tools/src/pen/penContinuation.ts, packages/path-tools/src/pen/penJoin.ts
- size: design
- cause: layer-space anchors compared with camera-space presses
- confidence: sure

## The harness cannot continue a path it just inserted
- where: packages/path-tools/src/pen/testing/penHarness.ts:134 (setup)
- scenario: Use setup to draw an open path with two clicks and Enter, then click its endpoint and draw another segment. The insert mock records the node in adapter.added, while the area and editable-path deps only see the initial scene record. The second drawing inserts a new node instead of continuing the first as a canvas would. An op-based insertion similarly only enters the inserted log.
- evidence: read
- severity: low
- fix:
- size: function
- cause: recorded insertions never update the readable scene
- confidence: sure

## Scene-backed snap sources in the harness see deleted paths
- where: packages/path-tools/src/pen/testing/penHarness.ts:142 (setup)
- scenario: Provide two initial paths and a snap source that reads scene geometry. Join a draft onto one path so the batch deletes its original node, then start another draft near the removed geometry. The stand-in edit scene has deleted it, while the separate scene used by the snap dep still contains the original path and can snap to it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: snap scene is seeded once from initial paths
- confidence: sure

## Endpoint picking excludes hits exactly on the advertised radius
- where: packages/path-tools/src/pen/penTargets.ts:60 (pathsNear)
- scenario: With an 8 px radius and a 1× view, press at (0, 0) against an open polygon pose from (8, 0) to (40, 20). nearestPathAnchor would accept the endpoint exactly 8 px away, as the close-radius test does, but the area query ends at x=8 and regionTakesByBounds rejects the touching box. The harness's inclusive rectangle test lets the endpoint through.
- evidence: read
- severity: low
- fix:
- size: line
- cause: strict area overlap before inclusive radius test
- confidence: sure

## Close hints use the zoom of the last press after the pointer changes views
- where: packages/path-tools/src/pen/penTrail.ts:34 (createPenTrail)
- scenario: Draw three anchors in a 1× CanvasView, then move into a 4× CanvasView showing the same scene. With snapping off and the pointer six world units from the first anchor, the stored 1× view lights an 8 px close hint even though the pointer is 24 px away in the current view. Clicking uses the current view's dep and adds an anchor.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penActions.ts, packages/core/src/canvas/SceneCanvas/PointerProviderIfRoot.tsx, packages/routing/src/ambient/PointerContext.tsx
- size: design
- cause: pointer view changes without refreshing its view dependency
- confidence: sure

## Starting a handle drag clears its first snap marks
- where: packages/path-tools/src/pen/penTrail.ts:27 (createPenTrail)
- scenario: With a live rubber band and a snap target at the first drag movement that crosses the threshold, start dragging out the next anchor's handle. pen.dragHandle computes the snapped handle and publishes its marks before calling trail.update. track then ends the old rubber-band session, whose end clears the same snap outcome store, leaving the snapped handle without marks until the next movement.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pen/penActions.ts
- size: function
- cause: previous snap session ends after the new session publishes
- confidence: sure

## Files read

packages/path-tools/src/pen/penScratch.ts
packages/path-tools/src/pen/penTargets.ts
packages/path-tools/src/pen/penTrail.ts
packages/path-tools/src/pen/testing/penHarness.ts
packages/path-tools/src/pen/usePenTool.ts

<!-- done: 10 findings, files read: 5 -->
