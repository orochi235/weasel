## Text keeps a bounds-relative custom paint after its lazy draw kind loads
- where: packages/renderer/src/textPaints.ts:52 (rememberTextPaints)
- scenario: Build a label with a bounds-relative custom paint while its registered draw-kind loader is pending. The initial conversion has no toLocalUnits hook to call, so the command keeps the authored paint. When the kind arrives, drawing starts using it but the command still carries the unconverted coordinates. Even measured paints refresh only when the font or text engine changes. A command built after the same kind loads runs its conversion hook.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textCommand.ts
- size: design
- cause: paint conversion ignores draw-kind registration changes
- confidence: sure

## Color-matrix composition corrupts overlapping output views from another window
- where: packages/renderer/src/state/colorMatrix.ts:13 (composeColorMatrix)
- scenario: A same-origin iframe allocates 21 floats and hands its parent two twenty-float views of that buffer at offsets 0 and 1. The parent composes the first view with the identity into the second. The output view fails the parent's instanceof Float32Array check, so the first output write overwrites the next input coefficient before it is read. A separate output buffer yields the original matrix as expected.
- evidence: read
- severity: low
- fix:
- size: line
- cause: realm-sensitive check in overlapping-buffer detection
- confidence: sure

## A same-URL image reload can render the previous texture after decode
- where: packages/renderer/src/textures/imageLoadCount.ts:5 (imageLoadCount)
- scenario: A registered HTMLImageElement displays a server image that changes in place at the same URL and dimensions. The app reloads the element and renders as soon as decode resolves, before the queued load event. The URL, dimensions and load count seen by GLTextureCache are all unchanged, so even a fresh render of a retained group can show the previous image. A reload to a different URL is detected before the event, as exercised by retain/retained.stale.test.ts.
- evidence: read
- severity: low
- fix: packages/renderer/src/cache/GLTextureCache.ts, packages/renderer/src/textures/registerTexture.ts
- size: design
- cause: pixel revision advances only on load event delivery
- confidence: likely

## Reusing a source style can change the line spacing of an already built text command
- where: packages/renderer/src/textCommand.ts:152 (textCommandFromPose)
- scenario: Build a two-line pose command with lineHeight 1.2, then reuse its style object for another pose and set lineHeight to 2 before drawing the first command. The first command draws with 2 because layoutOptsOf reads the aliased style, while its resolved font size, alignment, and remembered pose still come from the original build. The face-load test explicitly exercises rewriting the source pose style after building. The run-based builders also retain the supplied style object. This happens before the command is first drawn, without writing to the command.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textLayout.ts
- size: function
- cause: layout options read caller-owned style after command construction
- confidence: sure

## Files read
packages/renderer/src/spriteSheet.ts
packages/renderer/src/state/GroupState.ts
packages/renderer/src/state/colorMatrix.ts
packages/renderer/src/state/identityColorMatrix.ts
packages/renderer/src/strokeLengths.ts
packages/renderer/src/targetRect.ts
packages/renderer/src/test-seams.ts
packages/renderer/src/textBounds.ts
packages/renderer/src/textCommand.ts
packages/renderer/src/textLayout.ts
packages/renderer/src/textPaints.ts
packages/renderer/src/textRuns.ts
packages/renderer/src/textures/imageLoadCount.ts
packages/renderer/src/textures/registerTexture.ts
packages/renderer/src/warmPrograms.ts
packages/renderer/src/warnOnce.ts
<!-- done: 4 findings, files read: 16 -->
