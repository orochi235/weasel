## Rounding a corner changes which vertex an anchor-based stroke trim names
- where: packages/renderer/src/draw/pathPaint.ts:36 (drawPath)
- scenario: Draw `M0 0 L100 0 L100 100` with a round corner of radius 20 at the middle vertex and a stroke trimmed from `{ anchor: 0 }` to `{ anchor: 2 }`. The rendered ribbon stops at an anchor introduced by the corner expansion instead of reaching the authored endpoint. This also separates the ribbon endpoint from the end marker, which still uses the original path.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/cornersResolved.ts
- size: function
- cause: trim reaches the expanded path with authored anchor indices
- confidence: sure

## Retained image draws lose their measured size on cache hits
- where: packages/renderer/src/draw/retained.ts:102 (drawRetainedGroup)
- scenario: Show the same SVG in two canvases, first large and then small, after shrinking and regrowing its raster has established a floor in `vectorRaster.ts`. Pause one canvas after a small retained redraw hits the cache. Its last image draw is recorded as infinite in both dimensions by `noteDrawn(source)`, so the other canvas's small draws cannot age out the floor while the paused canvas stays live. A paused canvas drawing the same small image directly records its actual dimensions and lets the floor expire.
- evidence: read
- severity: low
- fix: packages/renderer/src/retain/RetainedSources.ts, packages/renderer/src/draw/uploadTexture.ts
- size: design
- cause: retained source tracking discards the recorded draw size
- confidence: sure

## Retaining a group can move the edge of an enclosing convex clip
- where: packages/renderer/src/draw/retained.ts:72 (drawRetainedGroup)
- scenario: On a single-sampled WebGL canvas with hull clips enabled, place a solid child that spans a rotated, off-grid convex clip inside a retained group. Direct drawing tests the snapped hull. The retained draw records the authored path and transform, then re-enters it on a target that cannot use hulls. It cuts against the unsnapped edges and can keep or drop edge pixels that the direct draw handles differently. The off-grid clip cases in `hullClip.browser.test.ts` describe this difference on ANGLE Metal.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/clip.ts
- size: function
- cause: retained clip replay discards snapped clip geometry
- confidence: likely

## Stretching a color glyph along one axis can leave it at the base raster resolution
- where: packages/renderer/src/draw/modelScale.ts:9 (modelScale)
- scenario: Draw an emoji at one base texel per device pixel and apply a group transform that stretches it 4× horizontally and shrinks it to ¼ height. `drawColorGlyphs` passes a scale of 1 to `sharperColorGlyph`, so the base raster is still used and its texels span four pixels horizontally. Requesting the sharper raster for the stretched axis would preserve detail there.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/colorGlyphs.ts
- size: function
- cause: geometric mean measures uniform scale for an axis-sensitive raster decision
- confidence: sure

## A registered paint can sample the wrong ramp when its second ramp grows the atlas
- where: packages/renderer/src/draw/paintBind.ts:46 (paintBindContext ramp)
- scenario: Fill the initial 16 ramp rows with distinct gradients, then draw a registered paint that blends one of those ramps with a new one. Its bind callback reads the existing ramp's `v` from `ctx.ramp`, then asks for the new ramp. The second call doubles the atlas height in the same texture, but the first normalized coordinate still refers to the old height. For row 0, the saved `0.5 / 16` now samples between rows 0 and 1, instead of row 0's center.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintKindTypes.ts, packages/renderer/src/cache/GradientRampAtlas.ts
- size: design
- cause: normalized ramp coordinates are handed out before atlas growth is finished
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

<!-- done: 5 findings, files read: 10 -->
