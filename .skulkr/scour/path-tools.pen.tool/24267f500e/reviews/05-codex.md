## The close hint and the click can resolve to different anchors
- where: packages/path-tools/src/pen/penTrail.ts:29 (createPenTrail)
- scenario: Draw three anchors, then hover over the first anchor with an existing open endpoint 7 px away on one side. Move the pointer 2 px to the other side of that endpoint, making it 9 px from the first anchor. With no snap source the hint stays off, but a click lands on the existing endpoint through placeAt and closes the draft. The preview should use the click's endpoint-first placement rule.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penTargets.ts
- size: function
- cause: the trail skips open-end placement
- confidence: sure

## A command-click on an unfinished one-anchor path cannot fall through to anchor placement
- where: packages/path-tools/src/pen/usePenTool.ts:170 (usePenTool)
- scenario: Place the first anchor, then Ctrl-click on Windows or Cmd-click on macOS at the next point. The finish action declines with fewer than two anchors and the plain click binding rejects the held modifier, so the second point is lost despite the finish action's documented fallback.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: strict plain-click modifier spec excludes the fallback input
- confidence: sure

## Updating pen option defaults discards the current draft
- where: packages/path-tools/src/pen/usePenTool.ts:160 (usePenTool)
- scenario: Keep the pen active with an unfinished path and rerender the host with a new autoCommitOnClose prop. The new toolOptions rebuilds the tool and its deactivation callback. useToolLifecycle compares callback identity and runs the old callback against the same scratch, erasing the path during an option update.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: deactivation callback identity depends on option defaults
- confidence: sure

## Coincident endpoints pick the path behind the visible one
- where: packages/path-tools/src/pen/penTargets.ts:62 (pathsNear)
- scenario: Stack two open paths starting at the same point and click their shared endpoint. The stock area query returns back-to-front via pickWalk, and nearestPathAnchor keeps the first equal-distance candidate. The pen continues the rear path where its documented ordering would select the front one.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: area query order passed through as front-to-back
- confidence: sure

## Endpoint lookup misses a visible endpoint on an offset parallax layer
- where: packages/path-tools/src/pen/penTargets.ts:40 (openEndNear)
- scenario: Pan the camera so a parallax layer's visible endpoint is displaced more than 8 px from its stored world position, then press directly on it. The stock area query carries the search box into the layer plane and finds the node. The nearest-anchor test then compares the layer's stored anchor against the unconverted camera-world press and rejects it instead of picking up the path.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penContinuation.ts, packages/path-tools/src/pen/penJoin.ts
- size: design
- cause: endpoint distance and placement mix camera and layer coordinates
- confidence: sure

## An endpoint exactly on the close-radius boundary can be dropped by the area query
- where: packages/path-tools/src/pen/penTargets.ts:60 (pathsNear)
- scenario: At 1× zoom with an 8 px radius, press at (0, 0) beside a path running from (8, 0) to (40, 0). The path bounds touch the query box at its right edge, and the stock area query rejects touching bounds before nearestPathAnchor can accept the inclusive 8 px distance. The harness's inclusive rectangle comparison masks this case.
- evidence: read
- severity: low
- fix:
- size: line
- cause: exclusive broad phase feeds inclusive endpoint test
- confidence: sure

## The harness supplies dependencies during drag callbacks that the dispatcher leaves empty
- where: packages/path-tools/src/pen/testing/penHarness.ts:199 (setup.drag)
- scenario: Draw three anchors with the default options, then drag from the first to close the path. The harness supplies insert in the end context and the test observes a commit. The production dispatcher supplies an empty end context, so closeCurrent calls commitPen without insert, clears scratch, and loses the path.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penActions.ts
- size: line
- cause: synthetic move and release contexts reuse start deps
- confidence: sure

## The harness cannot continue a path it just committed
- where: packages/path-tools/src/pen/testing/penHarness.ts:134 (setup)
- scenario: Use setup to draw and Enter-commit an open path, then click its endpoint to continue it. The insert stand-in records the pose in adapter.added, but areaSelect and editAnchors read only the separate scene record seeded by setup. Production sees the committed path and picks it up, while the harness begins a new draft.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mock insert and path queries use separate stores
- confidence: sure

## The close hint uses the previous view's zoom after crossing into another view
- where: packages/path-tools/src/pen/penTrail.ts:34 (createPenTrail)
- scenario: Place the draft anchors in a 1× view, then move into a 4× view of the same scene and hover 3 world units from the first anchor. The pointer store publishes the new view's world point and view id, but the trail still uses the 1× action deps and lights the close hint. A click uses the 4× view's deps, treats the distance as 12 px, and adds an anchor instead of closing.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penActions.ts
- size: design
- cause: trail pairs live pointer coordinates with last-action view deps
- confidence: sure

## The inactive pen retains the previous action's scene dependencies
- where: packages/path-tools/src/pen/penTrail.ts:46 (createPenTrail.stop)
- scenario: A host keeps its pen hook mounted while replacing the document or canvas. Draw in the old document and deactivate the pen. The listener and snap session stop, but followed still holds the old invocation's dependency bag, including its scene, until another pen action updates it or the hook unmounts. The stopped trail no longer needs those references.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stored deps survive trail teardown
- confidence: sure

## Files read

packages/path-tools/src/pen/penScratch.ts
packages/path-tools/src/pen/penTargets.ts
packages/path-tools/src/pen/penTrail.ts
packages/path-tools/src/pen/testing/penHarness.ts
packages/path-tools/src/pen/usePenTool.ts
<!-- done: 10 findings, files read: 5 -->
