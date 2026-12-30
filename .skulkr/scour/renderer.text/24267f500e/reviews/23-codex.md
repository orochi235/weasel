## Replacing a paint kind can leave newly visible text outlines culled
- where: packages/renderer/src/textBounds.ts:176 (settledTextBox)
- scenario: Draw text whose custom stroke paint converts to an unrasterizable tile, so placement drops the stroke. Put the text just outside the cull box, close enough that a thick outline would reach into it. Replace the paint kind with one that converts the same paint to a drawable solid. The cached stroke-free box survives the paint-kind version change, so the command can be culled before its outline is restored. A fresh command includes the outline's reach.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textPaints.ts
- size: function
- cause: text bounds cache omits paint placement changes
- confidence: sure

## A delayed fitted outline can return at its old weight
- where: packages/renderer/src/textRuns.ts:95 (takeFitFields)
- scenario: Create shrink-to-fit text with a custom outline paint whose conversion produces a tile that cannot yet rasterize. Placement removes the stroke. A face then loads and changes the fit scale. The face refresh skips copying the resized stroke because the current run has none. When a paint-kind replacement makes the outline drawable, the paint refresh restores the original stroke with its pre-load width, dash lengths and phase.
- evidence: read
- severity: low
- fix: packages/renderer/src/textPaints.ts
- size: design
- cause: unresolved paint discards current fitted stroke geometry
- confidence: sure

## A paint refresh can overwrite a refill published by its own callback
- where: packages/renderer/src/textPaints.ts:115 (refreshTextPaints)
- scenario: Refresh a retained command after a paint-kind change that makes its conversion register a new tile. A texture registry subscriber refills the same command with new text and solid paints during registration. The original refresh resumes and writes its old paints into the new runs. If the refill added a run, destructuring the missing old paint entry throws. The refill's published runs should retain their own paints.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textLayout.ts
- size: function
- cause: refresh publishes without checking for a nested refill
- confidence: sure

## A shaper can publish a refill that a face refresh then corrupts
- where: packages/renderer/src/textRuns.ts:69 (refreshRuns)
- scenario: Use a registered shaper that refills a retained command when asked for its small-caps feature after a face change. The outer refresh is still resolving the former text. After the nested refill publishes, the outer refresh writes the former text and face fields into the new runs, or throws if the refill added runs. The new text should remain published. Nested command builds from shaper callbacks are already considered by the command builders.
- evidence: read
- severity: low
- fix: packages/renderer/src/textCommand.ts
- size: function
- cause: face resolution calls out before writing to a refillable list
- confidence: sure

## A synchronous draw from a shadow-tree image load can sample the previous pixels
- where: packages/renderer/src/textures/imageLoadCount.ts:24 (loadUnderway)
- scenario: A web component registers a loaded image inside its shadow root as a texture and renders it. On a subsequent same-URL load with changed pixels and unchanged dimensions, the component's capture listener, registered before the renderer's, synchronously renders and exports the canvas. Window.event omits events whose invocation target is in a shadow tree. The texture stamp therefore keeps its old count during that draw and the texture cache skips uploading the new image. The renderer's capture listener updates the count afterward, too late for the synchronous export.
- evidence: read
- severity: low
- fix: packages/renderer/src/cache/GLTextureCache.ts
- size: design
- cause: in-progress load detection depends on Window.event
- confidence: likely

## A failed face refresh suppresses its own retry
- where: packages/renderer/src/textRuns.ts:69 (refreshRuns)
- scenario: After a shaper or face replacement, lay out existing small-caps text. The shaper's hasFeature callback throws once, a callback failure pattern already exercised by textCommand.nested.test.ts. refreshRuns records the new generation before asking the callback. The next draw after the caller catches the error skips resolving the runs and keeps their old synthesized capitals or feature flags until another generation change.
- evidence: read
- severity: low
- size: line
- cause: generation committed before resolution succeeds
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

<!-- done: 6 findings, files read: 17 -->
