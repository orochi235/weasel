## Live fit ignores path previews on ordinary marks
- where: packages/minimap/src/minimapMath.ts:96 (sceneLeafBounds)
- scenario: Bend a segment on an independently authored path using the path-edit preview. The renderer uses the override path even though the mark has no dependsOn field. The live fit skips path resolution for that mark and uses its pose box, so path geometry extending past the pose box during the preview can be cropped instead of framed.
- evidence: read
- severity: medium
- size: function
- cause: dependency-only gate on shown path resolution
- confidence: sure

## Document fit uses transient path overrides on dependent marks
- where: packages/minimap/src/minimapMath.ts:92 (sceneLeafBounds)
- scenario: With a "scene" fit, publish a temporary path extending beyond a dependent mark's stored derived geometry, then resize the minimap while the override is active. The resize recomputes the fit. The path resolver reads the override from the live scene even with the document pose callback, so the minimap frames the temporary path. Its fixed document frame should only reflect committed geometry.
- evidence: read
- severity: medium
- size: function
- cause: path resolver reads live override table during document fit
- confidence: sure

## Fit crops derived marks turned by their own pose
- where: packages/minimap/src/minimapMath.ts:97 (sceneLeafBounds)
- scenario: Fit a 100-by-20 derived bar turned a quarter turn, as in the derived shape-outline test. The renderer turns the bar upright, but the minimap fits its raw horizontal path bounds. In a square minimap the upright ends can fall outside the frame instead of fitting with padding. The same mismatch applies to the shown fit after a turn preview.
- evidence: read
- severity: medium
- size: function
- cause: path bounds measured before the painted pose's frame
- confidence: sure

## Files read

packages/minimap/src/index.ts
packages/minimap/src/layers.ts
packages/minimap/src/markers.ts
packages/minimap/src/minimapMath.ts
packages/minimap/src/pbt.fixture.ts
packages/minimap/src/useFitView.ts
packages/minimap/src/useMinimapInput.ts

<!-- done: 3 findings, files read: 7 -->
