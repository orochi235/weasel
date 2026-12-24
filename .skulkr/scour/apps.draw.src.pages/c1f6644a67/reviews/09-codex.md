## Canceling a paint scrub leaves its action running
- where: apps/draw/src/paintRenderers.tsx:27 (WdPaintLeaf)
- scenario: Start scrubbing a selected shape's fill opacity, then cancel the drag while the paint row stays mounted → PaintInput reports cancellation through its optional onCancel prop, which this row leaves unset. The action's preview and the row's in-progress value can survive the canceled drag instead of reverting immediately.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: omitted action cancellation callback
- confidence: sure

## A pending SVG import can populate a replacement document
- where: apps/draw/src/openSvg.ts:139 (importSvgFile)
- scenario: Pick a large SVG with Import, then run New while the chosen file's text is still loading → New replaces the pages on the same scene and invalidates outstanding Open requests, but the import has no document-lifetime check. Its shapes then appear in the new blank document instead of the document the user imported into.
- evidence: read
- severity: medium
- fix: apps/draw/src/fileCommands.ts, apps/draw/src/svgOpenOrder.ts
- size: design
- cause: pending imports ignore document replacement
- confidence: sure

## The loupe and eyedropper ignore scene dimming
- where: apps/draw/src/pageLayers.ts:16 (useLoupeSource)
- scenario: Enter a group with an opaque red shape outside the group in view → the workspace reduces that shape's alpha through its group-scoping alpha callback. The shared loupe and eyedropper source paints it at full opacity, so magnification shows an undimmed shape and color sampling returns red instead of the visible composite.
- evidence: read
- severity: medium
- fix: apps/draw/src/Editor.tsx, apps/draw/src/Workspace.tsx
- size: function
- cause: sampled scene projection omits workspace alpha callback
- confidence: sure

## Files read
apps/draw/src/openSession.ts
apps/draw/src/openSvg.ts
apps/draw/src/page.css
apps/draw/src/pageLayers.ts
apps/draw/src/paintRenderers.tsx
apps/draw/src/paperSizes.ts

<!-- done: 3 findings, files read: 6 -->
