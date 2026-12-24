## Canceling a second Open discards a first file that is still reading
- where: apps/draw/src/openSvg.ts:123 (openSvgFile)
- scenario: Choose a large SVG, invoke Open again while the first file's text is still loading, and cancel the second picker. The second call invalidates the first as soon as it takes a token, so the first file never opens. Canceling the second picker should leave the first accepted file pending.
- evidence: read
- severity: low
- fix:
- size: function
- cause: request supersession before picker acceptance
- confidence: sure

## A pending Import can add its artwork to a replacement document
- where: apps/draw/src/openSvg.ts:139 (importSvgFile)
- scenario: Choose a large SVG to import, then use New while its text is still loading. New replaces the contents of the same scene, and the late read adds the artwork to the new document. The import should be discarded when its target document is replaced.
- evidence: read
- severity: medium
- fix: apps/draw/src/fileCommands.ts, apps/draw/src/svgOpenOrder.ts
- size: function
- cause: missing document replacement check
- confidence: sure

## Canceling a paint edit leaves its preview active
- where: apps/draw/src/paintRenderers.tsx:28 (WdPaintLeaf)
- scenario: Start dragging opacity in a fill or stroke PaintInput, then cancel the gesture while the property panel stays mounted. PaintInput reports cancellation through its optional onCancel, which the wrapper omits. The preview action stays active instead of rolling back immediately.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: omitted cancellation callback
- confidence: sure

## Paint rows show inherited paint as None
- where: apps/draw/src/paintRenderers.tsx:20 (WdPaintLeaf)
- scenario: Open a saved WeaselDraw scene with a leaf whose fill is set to inherit and whose group supplies a color. Select the leaf. The canvas renders the inherited color, but the custom paint row drops the inheritance context and shows None instead of Inherit. A selection combining inherited and absent paints can likewise lose the distinction.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: custom renderer ignores leaf inheritance context
- confidence: likely

## Files read

apps/draw/src/openSession.ts
apps/draw/src/openSvg.ts
apps/draw/src/page.css
apps/draw/src/pageLayers.ts
apps/draw/src/paintRenderers.tsx
apps/draw/src/paperSizes.ts

<!-- done: 4 findings, files read: 6 -->
