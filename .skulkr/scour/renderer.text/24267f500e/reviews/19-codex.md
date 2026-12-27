## Text keeps unconverted bounds paint after its lazy paint kind loads
- where: packages/renderer/src/textPaints.ts:63 (refreshTextPaints)
- scenario: Declare a lazy paint draw kind with a bounds-to-local conversion, then build text with that kind in bounds units at a nonzero position before the loader resolves. The first conversion starts the load and returns the original paint. When the kind lands, a fresh text command converts its paint against the box, but the existing command still sends the original bounds coordinates to the now-registered binder. The paint refresh only checks font and text-engine generations, and it retains no paint recipe at all for a box with both dimensions supplied.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textCommand.ts
- size: design
- cause: text paint resolution ignores paint-kind registration changes
- confidence: sure

## Editing a source pose's style can change an existing text command's layout
- where: packages/renderer/src/textCommand.ts:152 (textCommandFromPose)
- scenario: Build a command for a multiline pose whose style sets lineHeight to 1.2. Edit that same source style object to set lineHeight to 2 before building the next command, as the in-place pose edit in textCommand.faceLoad.test.ts does with fontVariantCaps. Laying out the first command again reads 2 through layoutOptsOf because cmd.style still aliases pose.style. The earlier command should retain its original line spacing. If a text-layer box was already cached, its bounds can also disagree with the layout because the source edit advances neither its refill nor its generation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: command keeps the caller's mutable style even though the layout reads it later
- confidence: sure

## Text stroke accepts markers that glyph outlines silently discard
- where: packages/renderer/src/textCommand.ts:36 (textCommandFromRuns)
- scenario: Pass a painted Stroke with markerMid through a StyledRun to render a large outlined letter. The builder preserves the marker, and strokeReachAt includes its reach in the box, but outlineStrokeMeshCache explicitly removes the marker fields before tessellation. If glyph outlines are meant to have no heads, the text stroke type should reject marker options that drawing never uses.
- evidence: read
- severity: low
- fix: packages/text/src/runs.ts, packages/text/src/textStyle.ts, packages/text/src/runs/resolveRuns.ts
- size: design
- cause: text accepts the path stroke's marker fields
- confidence: sure

## A same-URL reload can permanently leave a registered image texture stale
- where: packages/renderer/src/textures/imageLoadCount.ts:5 (imageLoadCount)
- scenario: Register a loaded HTMLImageElement from a widget that already has a capture-phase load listener calling stopImmediatePropagation, and draw it once. Reload a same-size updated image at the same URL, such as a live preview served with no-cache. The earlier listener prevents the renderer's listener from running. GLTextureCache then sees an unchanged currentSrc, size and load count and keeps the old GPU pixels across subsequent frames. The reload should update the registered texture.
- evidence: read
- severity: low
- fix: packages/renderer/src/cache/GLTextureCache.ts, packages/renderer/src/textures/registerTexture.ts
- size: design
- cause: reload detection relies on delivery of a suppressible DOM event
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
