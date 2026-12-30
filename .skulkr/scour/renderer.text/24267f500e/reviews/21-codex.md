## A paint refresh can overwrite a newer text refill or throw
- where: packages/renderer/src/textPaints.ts:123 (refreshTextPaints)
- scenario: Lay out a command whose custom paint was registered after the command was built. During conversion, the kind's toLocalUnits callback refills that same command once with textCommandFromRunsInto. The callback can also run indirectly when conversion registers a texture and notifies textureRegistry subscribers synchronously. When the outer refresh resumes, it writes the old paints to the new runs because refill preserves the runs array. A refill from one run to two makes the second write destructure undefined. The new runs should keep the paints from their own build.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textCommand.ts
- size: function
- cause: refresh commits against a run list replaced during conversion
- confidence: sure

## A face refresh can overwrite a newer text refill or throw
- where: packages/renderer/src/textRuns.ts:75 (refreshRuns)
- scenario: Lay out a shrink-to-fit command after a font or text engine change. Resolving its remembered pose lays out the old text again to fit it and can call a registered shaper. If that shaper refills the same command once, the outer refresh then copies the old text and fit fields into the replacement runs, or throws if the replacement added a run. The new build should survive the refresh.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textCommand.ts
- size: function
- cause: refresh commits against a run list replaced during shaping
- confidence: likely

## A failed face refresh can permanently leave fallback runs in place
- where: packages/renderer/src/textRuns.ts:74 (refreshRuns)
- scenario: A shrink-to-fit pose was built on fallback metrics. After the real face lands, its registered shaper throws on the first fit measurement and succeeds on retry. The first refresh records the new generation before attempting the measurement. Every subsequent draw in that generation skips the refresh, leaving the fallback font size and tracking in place even though layout now uses the real face.
- evidence: read
- severity: low
- fix:
- size: function
- cause: generation committed before successful resolution
- confidence: sure

## Text culling can keep using a stroke-free box after a paint kind restores an outline
- where: packages/renderer/src/textBounds.ts:181 (settledTextBox)
- scenario: Build text with a custom outline paint whose registered conversion initially returns an unrasterizable tile. Placement drops the stroke and the first cull caches a stroke-free box. Replace the conversion with one that returns a solid paint. A visible draw refreshes the paints and restores the stroke, but subsequent culls of the same command still use the stroke-free box because neither the face generation nor the refill number changed. Pan until only the thick outline intersects the viewport and the command is culled despite its visible ink.
- evidence: read
- severity: low
- fix: packages/renderer/src/textPaints.ts
- size: function
- cause: bounds cache ignores paint refreshes that add or remove a stroke
- confidence: likely

## Fonts can refit text while its restored outline keeps the old stroke size
- where: packages/renderer/src/textPaints.ts:127 (refreshTextPaints)
- scenario: Build a shrink-to-fit text pose whose custom outline paint converts to an unrasterizable tile, so placement removes the stroke. The intended font loads and changes the fitting scale. refreshRuns has no current stroke to resize. When a replacement paint conversion restores the outline, refreshTextPaints restores the stroke from the original fit. The glyphs then use the new scale while the stroke width and dashes use the fallback scale.
- evidence: read
- severity: low
- fix: packages/renderer/src/textRuns.ts
- size: function
- cause: fit refresh cannot update the authored stroke snapshot used to restore paint
- confidence: sure

## A released image texture keeps emitting renderer-wide redraw notifications
- where: packages/renderer/src/textures/imageLoadCount.ts:8 (loadsOf)
- scenario: Register and draw a loaded HTMLImageElement as a texture, unregister it, and reuse the same element in a gallery outside the renderer. The first draw installs a load listener with no release path. Every later gallery load still calls notifyImageReady and wakes subscribed canvases even after the texture and its GPU copies have been dropped. The listener should leave with the last texture consumer.
- evidence: read
- severity: low
- fix: packages/renderer/src/textures/registerTexture.ts, packages/renderer/src/cache/GLTextureCache.ts
- size: design
- cause: image listener lifetime is independent of texture ownership
- confidence: sure

## A load handler inside a shadow tree can draw the previous texture frame
- where: packages/renderer/src/textures/imageLoadCount.ts:24 (loadUnderway)
- scenario: Draw a registered img inside a shadow root, then refresh the image from the same URL with the same pixel dimensions. An application capture listener installed on the img before its first draw renders synchronously during load. Window.event is unavailable for the shadow-tree listener, so the renderer still sees the old load count until its own capture listener runs. The first render from the application handler therefore reuses the old uploaded pixels even though the new image has loaded.
- evidence: read
- severity: low
- fix: packages/renderer/src/textures/registerTexture.ts
- size: design
- cause: in-flight load detection relies on Window.event
- confidence: likely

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
packages/renderer/src/textInputs.ts
packages/renderer/src/textLayout.ts
packages/renderer/src/textPaints.ts
packages/renderer/src/textRuns.ts
packages/renderer/src/textures/imageLoadCount.ts
packages/renderer/src/textures/registerTexture.ts
packages/renderer/src/warmPrograms.ts
packages/renderer/src/warnOnce.ts

<!-- done: 7 findings, files read: 17 -->
