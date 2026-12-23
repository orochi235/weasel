## A group clip can let pixels outside it contribute to the group's blur
- where: packages/renderer/src/DrawCommand.ts:59 (GroupDrawCommand.clip)
- scenario: Give a group a rectangular clip and a blur, and put a bright child entirely outside the clip but within the blur radius of its edge. The clip contract says the children paint only where the clip covers. The effects path in draw.ts enters the clip on the parent, then drawGroupWithEffects clears the clip stack in the source pass and draws the child. The completed blur is clipped on composite, but its glow still appears inside the clip. The effects path needs to honor the child-coverage promise, or the API documentation needs to specify that clips apply to the finished surface for these groups.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw.ts, packages/renderer/src/draw/groupEffects.ts
- size: design
- cause: clip applied only at composite for groups with effects
- confidence: sure

## Pixel flattening tolerances use the nominal DPR after tile edge rounding
- where: packages/renderer/src/WeaselRenderer.ts:339 (frameContext)
- scenario: Draw a curve into a 101 CSS-pixel-wide tile at DPR 1.25 and move its origin from x = 0 to x = 1. The rounded edge differences make the tile 126 device pixels wide before the move and 127 after it. In both frames frameContext divides the requested pixel tolerance by 1.25, even though the viewport scales the curve horizontally by 126/101 or 127/101. With a tolerance of 1.25 device pixels and a unit transform the tessellator receives 1 CSS pixel and can select that full error budget on both frames. In the 127-pixel tile this permits 127/101 device pixels of error, above the requested limit. The same calculation feeds id frames, although their read rect conversion already uses the actual per-axis scales.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/flattenTolerance.ts
- size: function
- cause: tolerance conversion ignores actual rounded viewport scale
- confidence: sure

## Files read

packages/renderer/src/DrawCommand.ts
packages/renderer/src/WeaselRenderer.ts
packages/renderer/src/batchBuffers.ts

<!-- done: 2 findings, files read: 3 -->
