## Canceling a sidebar paint scrub leaves the action preview active
- where: apps/draw/src/paintRenderers.tsx:22 (WdPaintLeaf)
- scenario: Begin scrubbing fill or stroke opacity in the Properties panel, then cancel the drag while the panel stays mounted. PaintInput dispatches cancellation through its optional onCancel callback, which this renderer omits. The ongoing action and its preview can remain active instead of restoring the starting paint.
- evidence: read
- severity: medium
- size: line
- cause: Dropped paint input cancellation callback
- confidence: sure

## A pending SVG import can land in a replacement document
- where: apps/draw/src/openSvg.ts:137 (importSvgFile)
- scenario: Choose a large SVG using Import, then choose New after the picker closes while File.text() is pending. New replaces the contents of the same scene and invalidates outstanding Open requests. Import supplies no validity check to pickAndRead, so its eventual result adds the old import to the new blank document. The import should be retired when its destination document is replaced.
- evidence: read
- severity: medium
- fix: apps/draw/src/fileCommands.ts, apps/draw/src/svgOpenOrder.ts
- size: design
- cause: Pending import tracks scene identity across document replacements
- confidence: sure

## Files read

apps/draw/src/openSession.ts
apps/draw/src/openSvg.ts
apps/draw/src/page.css
apps/draw/src/pageLayers.ts
apps/draw/src/paintRenderers.tsx
apps/draw/src/paperSizes.ts

<!-- done: 2 findings, files read: 6 -->
