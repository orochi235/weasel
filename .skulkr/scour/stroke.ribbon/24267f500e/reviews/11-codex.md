## Square and round cap triangles wind opposite to the ribbon body
- where: packages/stroke/src/tessellate/ribbon.ts:68 (emitCap)
- scenario: Stroke a horizontal segment from left to right with a square or round cap. The body triangles have positive signed area, while both cap branches emit negative signed area. A consumer drawing the returned mesh with back-face culling loses the caps.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reversed cap triangle indices
- confidence: sure

## Bevel and round join triangles wind opposite to the ribbon body
- where: packages/stroke/src/tessellate/ribbon.ts:325 (emitRoundJoin and emitBevel)
- scenario: Stroke a path that turns from +x to +y with a round or bevel join. The negative-side outside rim advances from below the corner to its right, but the join puts the pivot before the next rim vertex, yielding negative signed area while body triangles have positive signed area. With back-face culling, the outside corner disappears. Miter fallback also uses the reversed bevel winding.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reversed join triangle indices
- confidence: sure

## Dot rings cancel overlapping stroke outlines
- where: packages/stroke/src/tessellate/ribbonRings.ts:41 (dotRing)
- scenario: A path has a horizontal subpath that starts with a round dash and another subpath consisting of a round dot. Place the dot so it overlaps the first subpath's ribbon. The dot walks from the lower-y edge through the backward cap and has negative signed area, while the ribbon walks that edge forward and has positive signed area. Their overlap has winding zero and is lost during stroke-to-path conversion, although the mesh covers it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: dot perimeter walked in reverse
- confidence: sure

## A flat nib can collapse the angular sweep of a round join
- where: packages/stroke/src/tessellate/ribbon.ts:299 (emitRoundJoin)
- scenario: Use a horizontal nib with ratio 0 and a round join on a path that runs right and then down (+y). The incoming width is zero, so its outside vertex is at the joint and atan2(0, 0) returns 0. The outgoing outside vertex is on +x and also has angle 0, so the join has no angular sweep. The join should sweep a quarter turn from the incoming outward normal with radius growing from zero to the outgoing width.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zero-radius rim used to infer direction
- confidence: sure

## Miter tips leave the actual edge lines on tapers below the bevel threshold
- where: packages/stroke/src/tessellate/ribbon.ts:233 (emitJoin)
- scenario: Draw (0,0) → (10,0) → (10,10) with a miter join and full vertex widths 2, 3, 3. The incoming taper equals the default threshold 1.5 and retains its miter. The tip lands at (11.5,-1.5), but extending the incoming edge from (0,-1) through (10,-1.5) to the outgoing edge at x=11.5 gives (11.5,-1.575). The miter visibly breaks the incoming edge direction at larger stroke sizes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: centerline directions used for tapered edges
- confidence: sure

## Screen-width strokes sample the nib against the world tangent
- where: packages/stroke/src/tessellate/stroke.ts:162 (strokePolylines)
- scenario: A screen-width stroke with a directional nib has its widths calculated before its path enters the stroke metric, while expansion offsets it after that transform. On a +45° diagonal with metric diag(2,0.5), a horizontal zero-ratio nib gets a width factor of about 0.707 from the world tangent. The tangent in the space where the ribbon width is measured instead gives about 0.243. The same screen direction therefore draws a different nib width depending on whether it came from a stretched view or an already stretched path.
- evidence: read
- severity: medium
- fix: packages/stroke/src/tessellate/vertexWidths.ts
- size: function
- cause: nib direction sampled before metric mapping
- confidence: sure

## Shifted inner rectangles leave original corners bare with bevel or round joins
- where: packages/stroke/src/tessellate/stroke.ts:204 (alignedRect)
- scenario: An inner stroke of width 10 on a 100 by 100 rect with a bevel join follows a rect inset by 5. At the original top-left corner the bevel connects (0,5) to (5,0) and leaves the triangle at (0,0) bare. The centered double-width ribbon clipped to the original rect, as for the equivalent polygon, includes that triangle. Round joins and a miter limit below the right-angle ratio also leave the original corner bare.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: alignment shortcut ignores corner join geometry
- confidence: sure

## Files read

packages/stroke/src/tessellate/insets.ts
packages/stroke/src/tessellate/metric.ts
packages/stroke/src/tessellate/nib.ts
packages/stroke/src/tessellate/ribbon.ts
packages/stroke/src/tessellate/ribbonRings.ts
packages/stroke/src/tessellate/ribbonWindow.ts
packages/stroke/src/tessellate/stroke.ts

<!-- done: 7 findings, files read: 7 -->
