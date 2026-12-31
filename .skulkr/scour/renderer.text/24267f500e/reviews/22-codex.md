## A paint refresh can overwrite text that was refilled during conversion
- where: packages/renderer/src/textPaints.ts:115 (refreshTextPaints)
- scenario: Draw a command with a custom bounds paint after its paint kind has been replaced. The new kind's toLocalUnits callback synchronously refills that command with two solid runs instead of its old one. The refill keeps the runs array, so the outer refresh applies the old paint to the first new run and throws destructuring the missing paint for the second. The refill's paints and run count should survive.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textCommand.ts
- size: function
- cause: refresh commits against a run array whose contents can change during a callback
- confidence: sure

## A draw nested in paint conversion can restart the same refresh indefinitely
- where: packages/renderer/src/textPaints.ts:121 (refreshTextPaints)
- scenario: Replace the kind of a bounds paint already used by a command. Its new toLocalUnits callback draws that command in a separate preview renderer. Each preview draw sees the old paint version and calls the converter again until the stack overflows. A draw nested in the conversion should see the previous complete set of paints.
- evidence: read
- severity: medium
- size: function
- cause: paint refresh has no in-progress guard
- confidence: sure

## A restored text stroke can stay culled using its old stroke-free bounds
- where: packages/renderer/src/textBounds.ts:176 (settledTextBox)
- scenario: Draw outline text whose registered bounds paint converts its stroke to a tile that cannot rasterize. commandStroke drops the stroke and the culler caches the stroke-free box. Replace the paint kind with a converter that yields a valid paint. The paint registry version makes the stroke eligible for refresh, but the cull cache tests only face and engine generations and refills. Pan so only the restored wide stroke would intersect the viewport. The cached box rejects the command before draw can refresh its paint. The stroke-free text layer bounds cache has the same dependency gap.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textPaints.ts
- size: function
- cause: cull cache omits the paint conversion generation
- confidence: likely

## Changing paint kinds can leave a restored shrink-to-fit stroke at its old weight
- where: packages/renderer/src/textPaints.ts:127 (refreshTextPaints)
- scenario: A fitted pose initially resolves a bounds stroke through a custom paint kind whose converted tile cannot rasterize, so the placed stroke is undefined. The real font arrives and changes the fit scale. refreshRuns cannot resize the missing placed stroke. A replacement kind then converts the same authored paint to a valid paint, and refreshTextPaints reinstates the original stroke captured at the initial fit. A new command for the same pose uses the current fit for width, dash and dash offset.
- evidence: read
- severity: low
- fix: packages/renderer/src/textRuns.ts
- size: design
- cause: current fitted geometry is kept only on the placed stroke
- confidence: sure

## A shaper-triggered refill can combine old glyph positions with a new command origin
- where: packages/renderer/src/textLayout.ts:36 (laidOutText)
- scenario: A registered shaper synchronously refills the command while shaping its old text, moving it and changing the number of styled runs. The layout already started with the old contents, but laidOutText reads the position after shaping and drawText reads the refilled runs. The result can place the old glyphs at the new origin or look up a run removed by the refill. A draw should consume one complete version of the command.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textCommand.ts, packages/renderer/src/draw/text.ts, packages/renderer/src/draw/textLayer.ts
- size: design
- cause: layout and draw read different versions of a mutable command
- confidence: likely

## An earlier load listener in a shadow tree can draw stale texture pixels
- where: packages/renderer/src/textures/imageLoadCount.ts:24 (loadUnderway)
- scenario: A custom element registers a fully loaded image in its shadow root as a texture and draws it once. The image then reloads the same URL with new pixels of the same dimensions. An existing capture load listener on the image calls draw before the renderer's capture listener. Window.event is unavailable for listeners inside shadow trees, so the cache signature still matches and that draw uses the old pixels. The later listener corrects the count only after the synchronous draw.
- evidence: read
- severity: low
- fix: packages/renderer/src/cache/GLTextureCache.ts
- size: design
- cause: early load detection relies on Window.event
- confidence: sure

## A refill during small-caps refresh can be overwritten by the previous text
- where: packages/renderer/src/textRuns.ts:75 (refreshRuns)
- scenario: A one-run small-caps command is built before a face loads. When the face lands, its registered shaper's hasFeature callback synchronously refills the command with two plain runs. The original refresh resumes with a one-run result and writes its text and font size into the first new run, then throws when it reads fresh[1]. The successful refill should remain intact.
- evidence: read
- severity: medium
- size: function
- cause: refresh uses remembered resolution after its run array is refilled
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
packages/renderer/src/textInputs.ts
packages/renderer/src/textLayout.ts
packages/renderer/src/textPaints.ts
packages/renderer/src/textRuns.ts
packages/renderer/src/textures/imageLoadCount.ts
packages/renderer/src/textures/registerTexture.ts
packages/renderer/src/warmPrograms.ts
packages/renderer/src/warnOnce.ts

<!-- done: 7 findings, files read: 17 -->
