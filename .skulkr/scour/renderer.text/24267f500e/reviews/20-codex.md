## A paint refresh can overwrite a newer text refill
- where: packages/renderer/src/textPaints.ts:122 (refreshTextPaints)
- scenario: A drawn text command has a custom bounds paint. After the paint kind is replaced, its new conversion runs on the next draw. The conversion or the texture registration it triggers synchronously notifies a subscriber that refills the same command with solid text. The refresh resumes and writes the old text's paints into the newly published runs. If the refill added runs, destructuring the missing old paint entry throws. The subscriber's refill should remain intact.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textCommand.ts
- size: function
- cause: paint refresh commits across a synchronous callback without checking whether its target was refilled
- confidence: sure

## A failed face refresh is treated as successful
- where: packages/renderer/src/textRuns.ts:74 (refreshRuns)
- scenario: Build a small-caps command against a fallback, then install a shaper whose feature callback throws on the first attempt against the newly available face. The first draw throws. Subsequent draws skip re-resolution for that same face and keep the old synthesized capitals, even though the callback can now answer. The next draw should retry the failed refresh.
- evidence: read
- severity: low
- fix:
- size: function
- cause: refresh generation is committed before resolution succeeds
- confidence: sure

## A face refresh can copy the previous text into a newly refilled command
- where: packages/renderer/src/textRuns.ts:75 (refreshRuns)
- scenario: After a face lands, drawing a small-caps label calls the registered shaper's feature callback, which refills that label as plain text. The refresh still holds the earlier authored-runs record and copies its resolved text and sizes onto the replacement runs. If the replacement has more runs, it also throws when it reaches a missing source run. The new command should keep the refill's text and styling.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a face refresh commits after the authored list has been replaced
- confidence: sure

## Synchronous draws in a shadow-root image's load handler can sample stale pixels
- where: packages/renderer/src/textures/imageLoadCount.ts:24 (loadUnderway)
- scenario: Register an image inside a web component's shadow root as a shader texture. An existing capture load handler draws after the same URL reloads with different pixels at the same dimensions. The handler runs ahead of the renderer's listener, and the browser does not expose a shadow-tree event through Window.event. GLTextureCache sees the old count and an otherwise identical upload key, so that draw samples the prior pixels. A draw in the load handler should sample the newly loaded image.
- evidence: read
- severity: low
- fix: packages/renderer/src/cache/GLTextureCache.ts
- size: design
- cause: early load detection relies on Window.event
- confidence: likely

## A refill during shaping can leave the replacement command with the old glyph layout
- where: packages/renderer/src/textLayout.ts:36 (laidOutText)
- scenario: On a layout cache miss, a registered shaper synchronously refills the label being shaped from "Old" to "New" with the same layout options. The refill evicts the old runs' cache, but the cache miss already in progress can publish its old glyphs afterward under the same runs array and options. Use a single run so the shaper already holds "Old" when it calls the refill. The next draw can reuse the old glyphs even though the command now says "New".
- evidence: read
- severity: medium
- fix: packages/text/src/layout/layoutCache.ts, packages/renderer/src/textCommand.ts
- size: design
- cause: a cache miss can repopulate an entry that was invalidated during shaping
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

<!-- done: 5 findings, files read: 17 -->
