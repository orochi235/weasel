## Retained image draws keep oversized vector rasters pinned after zooming out
- where: packages/renderer/src/draw/retained.ts:102 (drawRetainedGroup)
- scenario: Draw a vector image large enough to raise its raster floor, then zoom out and hold the view still while its retained group is reused. The redraw records the smaller dimensions through drawImage, but every cache hit replaces that report with the default infinite size. vectorRaster.floorIdle counts the infinite size as a view that still needs the old floor, so the raster stays oversized even after the normal idle threshold.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/RetainedSources.ts, packages/renderer/src/draw/uploadTexture.ts
- size: design
- cause: retained sources discard the measured draw size
- confidence: sure

## Retaining a group replays its enclosing clip at different coordinates
- where: packages/renderer/src/draw/retained.ts:72 (drawRetainedGroup)
- scenario: On a single-sampled canvas with hull clipping, put a retained group of solid rectangles inside a slightly rotated rectangular clip. The enclosing clip has a snapped hull whose planes decide the ordinary draw. Retention records the authored path and transform, then enters that path again in an offscreen target where hullMap is disabled. The CPU-cut edge can land on the other side of a pixel center from the snapped hull edge, so toggling retention changes the boundary pixels.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/clip.ts
- size: function
- cause: retained clip replay loses the snapped hull
- confidence: likely

## Corner expansion moves anchor-based stroke trims
- where: packages/renderer/src/draw/pathPaint.ts:36 (drawPath)
- scenario: Draw the open path M0 0 L100 0 L100 100 with a bevel of radius 20 on anchor 1 and a stroke with trim.end set to { anchor: 1 }. The ribbon receives the expanded path, where anchor 1 is the start of the bevel, while the trim still names the authored anchor. The stroke stops before the bevel instead of at its authored position on the bevel. An end marker is resolved from the authored path and can sit beyond the ribbon's end.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/cornersResolved.ts
- size: function
- cause: trim anchor numbering is lost before stroke tessellation
- confidence: sure

## A raw fragment-coordinate paint drops glyphs beyond the scratch texture limit
- where: packages/renderer/src/draw/scratchPass.ts:140 (scratchPlacement)
- scenario: Use the raw gl_FragCoord.x stripe paint from textPaintPastEdge.browser.test.ts on a drawable canvas wider than the maximum texture side. Even a short line on the right of that canvas is dropped. Scratch placement needs a texture extending from x=0 through the line's right edge to preserve its absolute coordinates. Returning null silently removes the paint, and splitting the region into tiles leaves the same absolute-coordinate limit.
- evidence: read
- severity: low
- fix: packages/renderer/src/paintKindTypes.ts
- size: design
- cause: absolute fragment positions require an oversized scratch texture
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

<!-- done: 4 findings, files read: 10 -->
