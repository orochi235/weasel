# Findings: apps.draw.src.part2_4

## A `wd:corners` entry with a huge index hangs the import
- where: apps/draw/src/svgCorners.ts:40 (parseCorners)
- scenario: a corrupt or hand-edited file has `wd:corners="1e9:round:4"`. `Number('1e9')` is an integer ≥ 0, so it passes the check, and `while (out.length < index) out.push(null)` pushes a billion nulls. The tab hangs or runs out of memory while opening the file. It should reject an index past the anchor count (or past any sane bound) and fall back to `drawn`.
- evidence: read
- severity: low
- fix: apps/draw/src/svgCorners.ts
- size: line
- cause: unbounded index from file input
- confidence: sure

## Selection and clipboard export drop every warning, including a failed paint or font load
- where: apps/draw/src/svgExport.ts:262 (selectionToSvgString)
- scenario: copying a selection that uses a lazily loaded paint kind or face whose load fails. `serializeWarm` reports the failure through `opts.onWarn?.(…)`, but `selectionToSvgString` builds its options with no `onWarn`, and neither it nor `selectionToClipboardSvgString` accepts one. So the SVG put on the clipboard is missing that def and nobody is told. The same goes for the serializer's own "cannot carry this" warnings. `sceneToSvgString` reports both through `SceneToSvgOptions.onWarn`. The selection path should take and forward an `onWarn` too.
- evidence: read
- severity: low
- fix: apps/draw/src/svgExport.ts
- size: function
- cause: option missing on one path
- confidence: sure

## The default black for an imported shape or text is defined in three places
- where: apps/draw/src/svgInterop.ts:418 (DEFAULT_IMPORT_FILL)
- scenario: an imported path or text with no fill becomes black through `DEFAULT_IMPORT_FILL` (`{ paint: { color: '#000000' } }`) in svgInterop.ts. In svgImport.ts:28, `leafOfObj` uses its own `solid('#000000')`. `@weasel-js/svg`'s unpack.ts:259 already applies `DEFAULT_TEXT_FILL` from `@weasel-js/text`. Today all three give black, but they are three answers to one decision. A change to the kit's default (say, a theme ink) reaches only the text path through unpack, while draw keeps its hard-coded black. `objToSvgNode` (svgInterop.ts:189) also substitutes the import default on the export side. All of these should use `DEFAULT_TEXT_FILL`, or one shared default.
- evidence: read
- severity: low
- fix: apps/draw/src/svgInterop.ts, apps/draw/src/svgImport.ts
- size: line
- cause: duplicated default
- confidence: sure

## Files read
apps/draw/src/svgCorners.ts
apps/draw/src/svgEffects.ts
apps/draw/src/svgExport.ts
apps/draw/src/svgImport.ts
apps/draw/src/svgInterop.ts

<!-- done: 3 findings, files read: 5 -->
