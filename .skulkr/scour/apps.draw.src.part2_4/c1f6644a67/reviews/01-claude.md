## Import keeps its own copy of core's path-effect kind list, so an effect of any kind added later reopens as dead paths
- where: apps/draw/src/svgEffects.ts:27 (EFFECT_KINDS / decodeEffectAttrs)
- scenario: core's `PathEffect` union (packages/core/src/core/scene/pathEffects/effects.ts:45) gains a kind. Export writes it into `wd:effect` with no check, but `decodeEffectAttrs` rejects any kind missing from the hand-kept `EFFECT_KINDS` set, so the saved file reopens as a plain group of expanded paths and the effect is no longer live. Two definitions answer "which effects exist". Today the two lists match, so nothing fails yet.
- evidence: read (compared EFFECT_KINDS against the PathEffect union)
- severity: low
- fix: apps/draw/src/svgEffects.ts, packages/core/src/core/scene/pathEffects/effects.ts
- size: line
- cause: duplicated kind list instead of core's own definition
- confidence: sure

## SVG import's default black fill is defined twice, as `solid('#000000')` and `DEFAULT_IMPORT_FILL`
- where: apps/draw/src/svgImport.ts:28 (leafOfObj), apps/draw/src/svgInterop.ts:418 (DEFAULT_IMPORT_FILL)
- scenario: a path with no fill gets its default in `kitLeafToObj` (`DEFAULT_IMPORT_FILL`, `{ paint: { color: '#000000' } }`). A text with no fill is left undefined there and gets its default later, in `leafOfObj` (`{ paint: solid('#000000') }`). Export also falls back to `DEFAULT_IMPORT_FILL` for text in `objToSvgNode`. The two give the same black today, but changing one changes paths only or text only.
- evidence: read
- severity: low
- fix: apps/draw/src/svgImport.ts, apps/draw/src/svgInterop.ts
- size: line
- cause: one default with two definitions
- confidence: sure

## Files read
apps/draw/src/svgCorners.ts
apps/draw/src/svgEffects.ts
apps/draw/src/svgExport.ts
apps/draw/src/svgImport.ts
apps/draw/src/svgInterop.ts

<!-- done: 2 findings, files read: 5 -->
