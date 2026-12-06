# Findings: apps.draw.src.part2_4

## Export decides layer visibility itself instead of asking core's node gates
- where: apps/draw/src/svgExport.ts:181 (sceneSourceOf)
- scenario: `nodeGates.ts` says it is "the one place" export asks whether a node is shown, and it counts a layer as hidden only when `visible === false`. `sceneSourceOf` builds its own set with `!l.visible`. Today `scene.layers` always fills in `visible`, so the two give the same answer. A layer source that leaves `visible` out (the gate's `GatedLayer` allows that) would have every node on it dropped from the SVG while the canvas still draws it. The two rules will drift apart the next time either one changes.
- evidence: read
- severity: low
- fix: apps/draw/src/svgExport.ts
- size: line
- cause: duplicated visibility rule (use `hiddenLayerIds`)
- confidence: likely

## Imported `wd:params-*` values are not checked for range or integer-ness
- where: apps/draw/src/svgInterop.ts:162 (decodePathToolAndParams)
- scenario: a file with `wd:params-sides="5.5"`, or a star with `wd:params-ratio="-2"` or `"7"`, is accepted. Through `generatorOfObj` (svgImport.ts:12) it becomes a live polygon or star generator with a fractional side count or an inverted ratio. The next edit that regenerates the shape then draws something other than the imported path. Expected: keep integer sides/points and a ratio in (0, 1], otherwise import the shape as plain geometry.
- evidence: read
- severity: low
- fix: apps/draw/src/svgInterop.ts
- size: line
- cause: missing validation of carried params
- confidence: likely

## SVG's default black fill is written two ways for one import
- where: apps/draw/src/svgInterop.ts:418 (DEFAULT_IMPORT_FILL)
- scenario: `kitLeafToObj` and `objToSvgNode` fill a path or text that names no fill with `{ paint: { color: '#000000' } }`, a paint with no `kind`. `leafOfObj` (svgImport.ts:28) answers the same question for text with `solid('#000000')`, a `SolidPaint`. One imported file can therefore hold black fills of two different shapes. Code that compares paints, or a panel that switches on `paint.kind`, treats the two differently.
- evidence: read
- severity: low
- fix: apps/draw/src/svgInterop.ts, apps/draw/src/svgImport.ts
- size: line
- cause: one default defined in two places
- confidence: likely

## Files read
apps/draw/src/svgCorners.ts
apps/draw/src/svgEffects.ts
apps/draw/src/svgExport.ts
apps/draw/src/svgImport.ts
apps/draw/src/svgInterop.ts

<!-- done: 3 findings, files read: 5 -->
