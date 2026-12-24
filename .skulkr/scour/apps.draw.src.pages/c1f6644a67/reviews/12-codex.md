## A pending SVG import can add artwork to a replacement document
- where: apps/draw/src/openSvg.ts:139 (importSvgFile)
- scenario: Pick an SVG from a slow drive, then use File → New while its text is still loading. New replaces the pages on the same scene and invalidates pending Opens. The pending Import has no document check, so it inserts the old document's import into the newly created blank document when the read completes.
- evidence: read
- severity: medium
- fix: apps/draw/src/fileCommands.ts, apps/draw/src/svgOpenOrder.ts
- size: function
- cause: pending import does not track document replacement
- confidence: sure

## Canceling a second Open can discard an already selected file
- where: apps/draw/src/openSvg.ts:123 (openSvgFile)
- scenario: Choose a large SVG, reopen the file picker while the first file's text is still loading, then cancel. The second Open has already invalidated the first, so neither file opens and the original document remains. Canceling the second picker should leave the first selected file's Open pending.
- evidence: read
- severity: low
- size: function
- cause: picker invocation supersedes a selected file before a new file is chosen
- confidence: sure

## Canceling a paint scrub leaves the action preview running
- where: apps/draw/src/paintRenderers.tsx:27 (WdPaintLeaf)
- scenario: In the Properties panel, scrub the opacity of a selected shape's solid fill, then cancel the drag. PaintInput reports the cancellation through its onCancel prop. The leaf only wires input and change, so useActionEdit never cancels the live action and the preview can remain instead of restoring the original paint.
- evidence: read
- severity: medium
- size: line
- cause: omitted edit cancellation callback
- confidence: sure

## Files read

apps/draw/src/openSession.ts
apps/draw/src/openSvg.ts
apps/draw/src/page.css
apps/draw/src/pageLayers.ts
apps/draw/src/paintRenderers.tsx
apps/draw/src/paperSizes.ts

<!-- done: 3 findings, files read: 6 -->
