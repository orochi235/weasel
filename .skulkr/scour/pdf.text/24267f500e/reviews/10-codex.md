## Mixed-font raster fallback clips glyph ink to its advance and line box
- where: packages/pdf/src/textOps.ts:172 (writeText)
- scenario: Export a line containing an embedded Latin run and an italic run in a system face that only the renderer can draw, with a raster hook. A swash or italic overhang outside the system run's advance is cut off, as is ink above or below the line box. The same system run exported alone retains that ink because it takes the whole-command raster path. Isolate the fallback glyphs before rasterizing so their full ink can be included without duplicating neighboring vector text.
- evidence: read
- severity: medium
- fix: packages/pdf/src/groupOps.ts
- size: design
- cause: a crop of the original command substitutes for isolating the fallback glyphs
- confidence: sure

## Whole-command fallback can redraw glyphs the writer reports as omitted
- where: packages/pdf/src/textOps.ts:196 (writeText)
- scenario: Export a system-font label that requires the raster hook and includes a color emoji. The color glyph is reported as omitted at the initial glyph check. With no embedded or outlined item, the hook receives the original command minus decorations, and the renderer draws the emoji into the image. Adding an embedded run switches to slot clipping and can leave the same emoji out. The glyph report and the fallback paths should agree on whether it is drawn.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: whole-command raster bypasses per-glyph inclusion decisions
- confidence: sure

## Language spans extend across fallback ink from other runs
- where: packages/pdf/src/textOps.ts:181 (writeText)
- scenario: With document language en, export selectable French text followed by an English run whose face requires outlining or rasterization, then selectable English text. The French marked-content span stays open across the English paths or image because those item branches bypass the language transition. The French span should end before the English ink.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: language scope changes only on embedded segments
- confidence: sure

## Export can use stale bounds for local text gradients after font loading
- where: packages/pdf/src/textOps.ts:115 (writeText)
- scenario: Create an auto-sized text command with a local gradient before its font finishes loading, then export after the face changes the measured width, before the next renderer draw. The PDF recomputes layout but uses the old world coordinates already resolved into the run's paint. The renderer's laidOutText refreshes measured paints on outline generation changes, so the gradient reaches a different endpoint in the subsequent canvas draw.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textLayout.ts
- size: function
- cause: independent export layout bypasses measured-paint refresh
- confidence: likely

## A gradient fill can make an otherwise native glyph stroke disappear
- where: packages/pdf/src/textSegment.ts:299 (writeSegment)
- scenario: Supply valid TrueType embedding data and an outline callback that returns null, then export a normally weighted label with a centered solid 2-point stroke. A solid fill uses native fill-and-stroke successfully. Changing only the fill to a gradient switches to clipping followed by outline-only stroking, so the same supported stroke disappears. Retain native stroking in this case while keeping one selectable copy.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: non-solid fill unconditionally routes strokes through outlines
- confidence: sure

## Synthetic bold can erase an embeddable label with no outline callback result
- where: packages/pdf/src/textSegment.ts:294 (writeSegment)
- scenario: Export a label in a regular-only TrueType face requested in bold with a 50% opacity solid fill, using a font source that supplies embedding data and returns null for outlines. The opaque version paints through native fill-and-stroke. The translucent version emits invisible text, then skips all its glyphs. It should retain visible text using the available embedded glyphs.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: synthetic-bold branch assumes embeddability implies available outlines
- confidence: sure

## A pixel-sized arrowhead and its native shaft use different inset distances
- where: packages/pdf/src/strokeOps.ts:78 (writeNative)
- scenario: Put a horizontal connector with a world-unit shaft and an inset-bearing pixel-sized arrowhead under a group scaled 2× horizontally and 1× vertically. The head is placed in its screen metric, while the shaft is shortened by a scalar world distance. The shaft therefore stops at the wrong point against the head. The renderer passes each end's metric into ribbon trimming.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: native shaft trimming discards the marker spaces
- confidence: sure

## Outlined strokes discard screen-space placement for heads in the line paint
- where: packages/pdf/src/strokeOps.ts:127 (writeStroke)
- scenario: Export an arrow with a gradient shaft and a pixel-sized arrowhead inheriting the line paint, under a group scaled 2× horizontally and 1× vertically. The outline path constructs the head in world coordinates, so it stretches with the group. The equivalent head with its own paint goes through metric-aware placement. Inheriting the line's paint should not affect the head's dimensions.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeToPath.ts
- size: design
- cause: outline conversion receives numeric lengths without the marker spaces
- confidence: sure

## Native text stroking changes the ribbon of synthetic italic glyphs
- where: packages/pdf/src/textSegment.ts:285 (writeSegment)
- scenario: Request italic from a regular-only face and export a label with a thick centered solid stroke. The native branch shears the glyph with the text matrix then strokes its contour using a user-space line style. The renderer constructs the ribbon on the upright glyph and shears the ribbon along with it, changing the stroke silhouette, including the outer edges of vertical stems.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: text matrix shears the contour without shearing the stroke pen
- confidence: sure

## Files read
packages/pdf/src/strokeOps.ts  
packages/pdf/src/testing/noFonts.ts  
packages/pdf/src/textOps.ts  
packages/pdf/src/textOutlines.ts  
packages/pdf/src/textSegment.ts  
packages/pdf/src/writePdf.ts  

<!-- done: 9 findings, files read: 6 -->
