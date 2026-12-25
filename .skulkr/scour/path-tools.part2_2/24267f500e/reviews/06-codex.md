## Releasing an effect can delete one of its direct sources
- where: packages/path-tools/src/pathEffects/retarget.ts:106 (releasePathEffectAction)
- scenario: Make a hidden-source Bend A from shape X and path P, then a hidden-source Repeat B from A and X, and release A alone. B is removed as A's dependent, but the show pass still counts B as a holder of X. The hidden-source delete pass then sees both holders leaving and deletes X. Release should preserve and show X, a direct source of the selected effect.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source visibility ignores the dependent removal closure
- confidence: sure

## A closed contour blocks Reach on a nearby open contour of the same path
- where: packages/path-tools/src/reach/reachToMeet.ts:72 (endNearPress)
- scenario: A compound path has a closed contour through the click and an open stroke endpoint two pixels away. The click radius is six pixels and the open end has a stroke ahead to meet. Reach picks the nearest contour before testing for open ends, so it skips the whole node. It should consider the nearby open contour on that node.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: contour ranking precedes open-end eligibility
- confidence: sure

## Reach can extend the farther endpoint of a compound path
- where: packages/path-tools/src/reach/reachToMeet.ts:80 (endNearPress)
- scenario: Click at (0, 0) on a compound path with one horizontal subpath running from (-50, 0) to (50, 0) and another starting at (0, 2) and rising to (0, 30). Both are within the default six-pixel reach. The action looks at ends only on the horizontal subpath and can extend its end 50 pixels away even though the same node has an eligible end two pixels away.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint ranking is restricted to one contour
- confidence: sure

## Sand replay can preserve wider portions of a stroke after Size is explicitly set
- where: packages/path-tools/src/sand/sand.ts:138 (sandAction)
- scenario: A live binding supplies radius 24 for the first half of a Sand stroke and 12 for the rest. After editing the operation's Size to 8 and then explicitly setting it to 12, the first half once again gathers anchors up to 24 pixels away. Explicit replay at 12 should sweep the entire recorded trail at 12.
- evidence: read
- severity: low
- fix:
- size: function
- cause: final sample radius is used as a proxy for the entire trail
- confidence: sure

## Poise projects drags in world units under an anisotropic view
- where: packages/path-tools/src/poise/poiseHandles.ts:107 (poiseHandlesAction)
- scenario: With view scale (2, 1) and a grip whose slide vector is (10, 10) in world units, drag ten screen pixels right and twenty screen pixels up. This is perpendicular to the displayed slide vector (20, 10), so the closest displayed grip stays put. The world-space displacement (5, -20) instead reduces the factor to 0.25 and visibly flattens the curve.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pointer projection uses the world metric instead of the screen metric
- confidence: sure

## Resample can discard a shape generator even when every anchor stays put
- where: packages/path-tools/src/resample/resample.ts:71 (resamplePathAction)
- scenario: Select a four-sided polygon made with the Polygon tool and run Resample with the default count and Keep corners on. The four fixed corners and straight sides already satisfy the request. The action still passes the result to reshapeOps, which strips the shape generator, so the polygon loses its generator controls despite the unchanged outline.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reshaping is unconditional even for geometrically unchanged output
- confidence: sure

## Files read

packages/path-tools/src/pathEffects/retarget.ts
packages/path-tools/src/pathEffects/settingsForm.ts
packages/path-tools/src/pathEffects/spine.ts
packages/path-tools/src/pathStructure/directionMarks.ts
packages/path-tools/src/pathStructure/pathStructure.ts
packages/path-tools/src/pathsPreset.ts
packages/path-tools/src/pbt.fixture.ts
packages/path-tools/src/pencil/usePencilTool.tsx
packages/path-tools/src/poise/poiseHandles.ts
packages/path-tools/src/poise/poiseMarks.ts
packages/path-tools/src/presets.ts
packages/path-tools/src/reach/reachToMeet.ts
packages/path-tools/src/reach/useReachTool.ts
packages/path-tools/src/resample/resample.ts
packages/path-tools/src/sand/sand.ts
packages/path-tools/src/sand/useSandTool.ts
packages/path-tools/src/segmentType/convertSegments.ts
packages/path-tools/src/settingsFields.ts

<!-- done: 6 findings, files read: 18 -->
