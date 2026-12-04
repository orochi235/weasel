## A geometry length in `vw`, `vh`, `vmin` or `vmax` is read as a bare user-unit number, while media queries resolve the same units against the viewport
- where: packages/svg/src/lengths.ts:139 (lengthOf)
- scenario: `<svg width="400" height="200"><rect width="50vw" height="10"/></svg>` → `lengthOf` finds no fixed or em scale for `vw`, warns `unit "vw" is not converted; read as 50`, and the rect is 50 wide. A browser draws it 200 wide (50% of the 400px viewport). The same document's `@media (min-width: 50vw)` goes through `media.ts` `lengthPx`, which does resolve `vw` against the environment's width, so the parser gives two answers for what one `vw` is. The root's own `width="100vw"` passes `outerSide`'s `SIDE` test and is silently read as 100 (its `onWarn` is a no-op), which then sizes the media environment as well.
- evidence: read
- severity: low
- fix: packages/svg/src/lengths.ts, packages/svg/src/media.ts
- size: function
- cause: viewport units missing from the geometry length reader; media's unit table is a second definition
- confidence: sure

## `svgStrokeFromKit` writes a stroke with no paint even when it carries no marker, which its doc says it leaves out
- where: packages/svg/src/kitPaint.ts:33 (svgStrokeFromKit)
- scenario: a kit leaf or container whose stroke is `{ width: 2 }` with no `paint` and no markers → the function returns `{ paint: { kind: 'none' }, width: 2, … }` instead of `undefined`. Its doc says "one with no paint is written only where it carries a marker". `strokeAttrsFor` then writes `stroke="none" stroke-width="2"` plus any cap, join and dash. On a container, `groupPaintFromKit` (kitInherits.ts:35) sets `out.stroke`, so the `<g>` writes the whole stroke family and every child that doesn't inherit has to restate it (`groupPaintAttrs`/`fitLeafXml` resets). Nothing draws differently, but the output carries a stroke the kit never draws, and on reparse the stroke comes back with a `none` paint instead of no stroke.
- evidence: read
- severity: low
- fix: packages/svg/src/kitPaint.ts
- size: line
- cause: the marker condition in the doc is never checked
- confidence: likely

## Files read
packages/svg/src/groupBox.ts
packages/svg/src/groupPaint.ts
packages/svg/src/groupPaintXml.ts
packages/svg/src/hiddenElement.ts
packages/svg/src/hugeStrokeBounds.bench.ts
packages/svg/src/index.ts
packages/svg/src/internal.ts
packages/svg/src/kitInherits.ts
packages/svg/src/kitPaint.ts
packages/svg/src/laidLines.ts
packages/svg/src/lengths.ts
packages/svg/src/lowerLeaf.ts
packages/svg/src/markerDefs.ts
packages/svg/src/media.ts

<!-- done: 2 findings, files read: 14 -->
