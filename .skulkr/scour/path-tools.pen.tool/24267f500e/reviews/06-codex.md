## A nearby final anchor prevents closing a valid subpath
- where: packages/path-tools/src/pen/penTargets.ts:47 (closableFirst)
- scenario: At 1× with an 8 px close radius, draw anchors at (0,0), (40,20), and (0,6). Click (0,0). The pen appends another anchor instead of closing the three-anchor subpath. The last-to-first segment is 6 px long, and zooming in before clicking makes the identical geometry closable.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: close hit radius used to detect coincident anchors
- confidence: sure

## A snap-assisted close previews a different endpoint from the committed path
- where: packages/path-tools/src/pen/penTargets.ts:37 (placeAt)
- scenario: With a closable draft, move just outside the first anchor's hit circle and let a grid or guide snap the point inside the circle, a few pixels away from the anchor. The close ring lights up, but the rubber band ends at the snapped point. Clicking closes to the first anchor. The preview should end at the first anchor as it does when the raw pointer is inside the circle.
- evidence: read
- severity: low
- fix:
- size: line
- cause: snap-assisted close returns the snap point instead of the closure point
- confidence: sure

## The pen test harness treats Bézier handles as anchors and misses curve interiors
- where: packages/path-tools/src/pen/testing/penHarness.ts:79 (standInScene)
- scenario: Supply a cubic path through the harness's typed `paths` option and probe its area dep with a small rectangle around an off-curve control point or a point on the middle of the curve. The stand-in returns a hit at the control point and misses the curve interior if the rectangle contains no stored coordinate pair. The real dep intersects the drawn silhouette, so endpoint-targeting tests can pass with candidate sets the canvas would never return.
- evidence: read
- severity: low
- fix:
- size: function
- cause: raw coordinate pairs used as the area intersection test
- confidence: sure

## Pen close hints stay stale after the kit radius changes
- where: packages/path-tools/src/pen/usePenTool.ts:150 (usePenTool)
- scenario: Hold the pointer 10 px from the first anchor of a closable draft and change the enclosing KitSettingsProvider's pen close radius from 8 to 12. The pen keeps the old cursor and ring until a pointer or modifier update, while a click already reads 12 and closes. useKitSettings reads the stable store context and does not subscribe to the setting. Even a render caused by the same provider update can read the old store value before the provider's insertion effect stages the new one.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: render-time radius read from an imperative store without a setting subscription
- confidence: sure

## Harness insertion can overwrite a seeded path
- where: packages/path-tools/src/pen/testing/penHarness.ts:149 (setup)
- scenario: Seed setup with a path named o1, draw a separate path, and finish it. The fake adapter mints o1 for its first insertion and the commit wrapper calls put with that id, replacing the seeded path in both the scene record and the snap scene. A subsequent click can no longer continue the original, even though the drawing was committed as a separate node.
- evidence: read
- severity: low
- fix:
- size: function
- cause: generated IDs do not reserve existing scene IDs
- confidence: sure

## Pen point snapping uses the root camera in a secondary view
- where: packages/path-tools/src/pen/penTrail.ts:36 (createPenTrail track)
- scenario: Draw in a registered secondary view zoomed to 4× while the root is 1×. With an 8 px snap reach, an eligible snap target 5 world units away can pull the rubber band 20 screen pixels. The trail resolves the secondary camera for endpoint picking, but its point snap request carries no view ID. The built-in snap dep then uses the root camera and root LOD. Click placement also omits the ID and can commit the same out-of-reach snap.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pen/penActions.ts, packages/core/src/domains/snap/pointSnap.ts
- size: design
- cause: view ID omitted from pen point snap sessions
- confidence: sure

## Files read

packages/path-tools/src/pen/penScratch.ts
packages/path-tools/src/pen/penTargets.ts
packages/path-tools/src/pen/penTrail.ts
packages/path-tools/src/pen/testing/penHarness.ts
packages/path-tools/src/pen/usePenTool.ts

<!-- done: 6 findings, files read: 5 -->
