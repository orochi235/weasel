## SVG's initial black fill is defined twice, in two shapes, on the import path
- where: apps/draw/src/svgImport.ts:28 (leafOfObj), apps/draw/src/svgInterop.ts:419 (DEFAULT_IMPORT_FILL)
- scenario: an imported text with no fill gets `{ paint: solid('#000000') }` in `leafOfObj`, while an imported path with no fill (and an exported text with `fill` undefined) gets `DEFAULT_IMPORT_FILL`, `{ paint: { color: '#000000' } }`, with no `kind`. The same question, what an unfilled SVG element paints, has two answers in two shapes. Both render black today, but anything that compares fills or keys on `paint.kind` (a fill swatch, dedupe, a "same fill" check) sees the two as different, and a change to one default misses the other.
- evidence: read
- severity: low
- fix: apps/draw/src/svgImport.ts, apps/draw/src/svgInterop.ts
- size: line
- cause: duplicated default constant
- confidence: sure

## Files read
apps/draw/src/svgCorners.ts
apps/draw/src/svgEffects.ts
apps/draw/src/svgExport.ts
apps/draw/src/svgImport.ts
apps/draw/src/svgInterop.ts

<!-- done: 1 findings, files read: 5 -->
