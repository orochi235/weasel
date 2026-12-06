## Copy-as-SVG drops every export warning, including a failed paint/font load
- where: apps/draw/src/svgExport.ts:281 (selectionToSvgString)
- scenario: copying a selection that uses a lazily loaded paint kind or a face whose load fails (or anything the serializer reports through `onWarn`, such as what SVG cannot carry as the canvas draws it). `selectionToSvgString` passes no `onWarn` to `serializeWarm`, so `opts.onWarn?.(…)` is a no-op: the clipboard SVG is written without that def and nobody is told. `sceneToSvgString` takes and forwards `onWarn` for the same situation, so the two export paths answer "tell the user what the SVG lost" differently. It should accept an `onWarn` and pass it through, as the file export does.
- evidence: read
- severity: low
- fix: apps/draw/src/svgExport.ts, apps/draw/src/Toolbar.tsx
- size: function
- cause: option missing on one export path
- confidence: sure

## Files read
apps/draw/src/svgCorners.ts
apps/draw/src/svgEffects.ts
apps/draw/src/svgExport.ts
apps/draw/src/svgImport.ts
apps/draw/src/svgInterop.ts

<!-- done: 1 findings, files read: 5 -->
