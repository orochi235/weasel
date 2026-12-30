## Retained rendering misplaces whole-module WebGPU shaders
- where: packages/renderer/src/draw/retained.ts:63 (drawRetainedGroup)
- scenario: Put a WebGPU shader command with a complete WGSL module and a constant-color fragment entry point inside a retained group. Its ordinary vertex stage emits clip coordinates without the kit viewport uniform. Retention accepts it because the fragment stage does not read position. The retained scratch pass shifts and extends the viewport beyond the target, so WebGPU clamps it. The shader never applies the compensating clip-space transform and the quad is moved or scaled inside the retained texture. The same command drawn in place uses the canvas viewport and covers its requested bounds.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/retained.ts, packages/renderer/src/paintedBounds.ts
- size: function
- cause: retention checks fragment position but omits vertex viewport compatibility
- confidence: sure

## A paint binding can sample the wrong ramp when its second ramp grows the atlas
- where: packages/renderer/src/draw/paintBind.ts:44 (paintBindContext)
- scenario: A registered paint blends two ramps by calling ctx.ramp twice in bind and returning the two row coordinates as uniforms. Render enough distinct gradients to leave one free row, then draw the paint with two new ramps. The first call returns a coordinate based on the old atlas height. The second doubles that height in place, so at draw time the first coordinate samples a different row. Both coordinates should still identify their requested ramps when the bind result draws.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/paintBind.ts, packages/renderer/src/paintKindTypes.ts, packages/renderer/src/cache/GradientRampAtlas.ts
- size: design
- cause: normalized row coordinates escape before atlas allocation is complete
- confidence: sure

## Nonuniform scaling can suppress a sharper emoji bake on the enlarged axis
- where: packages/renderer/src/draw/modelScale.ts:12 (modelScale)
- scenario: Draw a raster emoji at its base bake size and stretch the group 4× horizontally and ¼× vertically. The geometric mean is 1, so drawColorGlyphs reports no magnification and sharperColorGlyph never requests a larger bake. Each base texel still spans four horizontal device pixels, visibly blurring the stretched glyph. The color-glyph bake request needs to account for the enlarged axis.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/colorGlyphs.ts, packages/renderer/src/draw/modelScale.ts
- size: function
- cause: outline-tier scale heuristic reused for bitmap resolution
- confidence: sure

## Files read

packages/renderer/src/draw/image.ts
packages/renderer/src/draw/mesh.ts
packages/renderer/src/draw/modelScale.ts
packages/renderer/src/draw/paintBind.ts
packages/renderer/src/draw/pathPaint.ts
packages/renderer/src/draw/patternBatch.ts
packages/renderer/src/draw/quad.ts
packages/renderer/src/draw/retained.ts
packages/renderer/src/draw/scratchPass.ts
packages/renderer/src/draw/stencil.ts

<!-- done: 3 findings, files read: 10 -->
