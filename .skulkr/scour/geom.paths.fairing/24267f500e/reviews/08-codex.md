## Two-sample refits can exceed the requested tolerance
- where: packages/geom/src/paths/fitRun.ts:92 (fitOne)
- scenario: The two-point tangent case in fitRun.test.ts uses endpoints (0,0) and (10,0), inward handles at 45 degrees above the line, and tolerance 0.1. The refit puts both controls about 2.36 units above the line and its midpoint about 1.77 units above it. A greedy split can use the same unchecked fallback between adjacent samples when a longer run failed the tolerance check.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/fitRun.ts
- size: function
- cause: two-point fallback bypasses distance check
- confidence: sure

## The fit distance check rejects nearby runs that double back
- where: packages/geom/src/paths/fitHandles.ts:134 (worstFromPolyline)
- scenario: Compare a straight cubic from (0,0) to (10,0) with one-third controls against the run (0,0), (8,0.2), (2,0.2), (10,0), at tolerance 0.5. The whole run and cubic are within 0.2 in either direction. After the sample at x=8, the next lookup cannot see any cubic edge near x=2, so the fit fails. Refit callers can produce backtracking samples when simplifying a folded segment or applying a warp that folds it.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/fitHandles.ts
- size: function
- cause: closest-edge search assumes monotone correspondence
- confidence: sure

## A contour wholly inside the fill can protrude from its grown boundary
- where: packages/geom/src/paths/growRegion.ts:73 (growRegion)
- scenario: Grow the same-wound contours `M0 0 H100 V100 H0 Z M80 40 L99 50 L80 60 Z` by 2 using the default miter join. The interior triangle contributes no boundary to the source fill. Its tip nevertheless gets a miter extending to x = 99 + 2 × sqrt(461)/10, about 103.29, beyond the outer square's new right edge at x=102. Dropping the triangle from the input leaves the same original fill but removes the protrusion.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/growRegion.ts
- size: function
- cause: contours surrounded by fill are offset as boundaries
- confidence: sure

## Retraction reports no change when it converts a cubic to a line
- where: packages/geom/src/paths/handleEdits.ts:19 (retractHandles)
- scenario: Decode `M0 0 C0 0 10 0 10 0` and retract both endpoints. Both handle objects are deleted, which would encode a line, but the function returns false because both handle positions were already on their anchors. An edit callback using that return value discards the conversion. The existing no-change case with a live handle at the far end still encodes a cubic and does not need to change.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/handleEdits.ts
- size: function
- cause: change detection compares coordinates without checking segment kind
- confidence: sure

## Files read

packages/geom/src/paths/eulerSpiral.ts
packages/geom/src/paths/extremaAnchors.ts
packages/geom/src/paths/fairing.ts
packages/geom/src/paths/fitHandles.ts
packages/geom/src/paths/fitRun.ts
packages/geom/src/paths/growOffset.ts
packages/geom/src/paths/growRegion.ts
packages/geom/src/paths/handleEdits.ts
packages/geom/src/paths/joinAnchors.ts
packages/geom/src/paths/kneadPath.ts

<!-- done: 4 findings, files read: 10 -->

