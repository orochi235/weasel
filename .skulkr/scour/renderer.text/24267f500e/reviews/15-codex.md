## Unregistering a shader texture does not suppress the draw as documented
- where: packages/renderer/src/textures/registerTexture.ts:155 (unregisterTexture)
- scenario: Register an image for a shader that adds a sampled texture to an opaque base color, then unregister the handle and draw the same command. The shader still renders its base color because setUniform binds the unset transparent texture and continues drawing. The documented behavior says the draw command draws nothing, so a caller relying on unregister to hide it leaves visible pixels behind.
- evidence: read
- severity: low
- size: line
- cause: lifetime documentation describes dropping the draw instead of clearing the sampler
- confidence: sure

## A same-URL image reload can draw stale pixels inside its load callback
- where: packages/renderer/src/textures/imageLoadCount.ts:5 (imageLoadCount)
- scenario: A caller registers an already loaded image and arranges for a one-shot render on each load with a capture listener installed before the first draw. Reload the image from the same URL with new content at the same dimensions. The preexisting listener renders before the counter's capture listener runs. GLTextureCache then sees the same URL, dimensions and load count and keeps the previous upload even though the new image has loaded. With event-driven rendering that can be the only frame for the new content.
- evidence: read
- severity: low
- fix: packages/renderer/src/textures/registerTexture.ts, packages/renderer/src/cache/GLTextureCache.ts
- size: design
- cause: reload detection depends on load listener registration order
- confidence: sure

## Text commands never rebase a bounds paint when its lazy kind finishes loading
- where: packages/renderer/src/textPaints.ts:52 (rememberTextPaints)
- scenario: Build a label filled with a bounds-space mesh gradient before the lazy mesh kind from packages/paint-kinds/src/paintKinds.ts has loaded. paintToLocalUnits starts the loader and returns the unconverted fill. When the kind lands, the same command goes on passing that fill to the binder with its patch coordinates still in the unit box, so the gradient does not cover the label's box. Rebuilding the same command then maps those patches correctly. With explicit dimensions no original paint is saved, with measured dimensions the refresh checks only outline generation, and the pose builder only resolves once.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textCommand.ts
- size: design
- cause: paint conversion does not track paint kind availability
- confidence: sure

## Refreshing a scripted run can read another command's edited font size
- where: packages/renderer/src/textRuns.ts:28 (rememberAuthoredRuns)
- scenario: Build a command from a superscript run with fontSize set to a mutable { px: 16 } and reuse that authored run for a second command by setting its size object's px to 24. The first command's resolved run still contains 16 and the caller never edits the command. Once a face loads, refreshRuns resolves the first command from its shallow copy, reads 24 from the shared object, and changes the first label's size and wrap. The captured size should stay 16.
- evidence: read
- severity: low
- size: function
- cause: authored run snapshot shares nested screen lengths
- confidence: sure

## A full-canvas tile can round one pixel larger than its backing buffer
- where: packages/renderer/src/targetRect.ts:35 (deviceRectFor)
- scenario: Size a backing canvas at CSS width 333.6666665 and DPR 1.5, then give a shared-context renderer the full canvas width at origin zero. The physical width before rounding is 500.49999975. The backing buffer and standalone viewport round to 500 columns, while the tile snaps up to 501. It maps its content across that extra column and the framebuffer clips it, so the same full-canvas drawing uses different horizontal mapping with a target.
- evidence: read
- severity: low
- size: design
- cause: buffer sizes and tile edges use different half-pixel rounding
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
<!-- done: 5 findings, files read: 16 -->
