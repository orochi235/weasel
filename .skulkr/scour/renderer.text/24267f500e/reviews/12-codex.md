## Retained text poses keep fallback small caps and script metrics after their font loads
- where: packages/renderer/src/textCommand.ts:136 (textCommandFromPose)
- scenario: Build a text pose command with superscript or small caps while its web font loads, then reuse it after the font registers its own script metrics or small-cap features. Layout gets the registered face but the pose command still carries fallback size and shift or synthesized uppercase text. A freshly built command and layoutTextPose use the loaded face's run settings.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textRuns.ts, packages/text/src/layout/textPoseLayout.ts
- size: design
- cause: pose commands omit the authored inputs needed to refresh runs
- confidence: sure

## Retained shrink-to-fit poses keep the fallback font's fit scale
- where: packages/renderer/src/textCommand.ts:136 (textCommandFromPose)
- scenario: Build a fixed-width pose with fit set to shrink while its web font loads. If the loaded face is wider than the fallback, relayout uses the new advances at the old fitted size and can overflow the box or create additional lines. layoutTextPose called after registration recomputes the fitting scale.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textRuns.ts, packages/renderer/src/textLayout.ts
- size: design
- cause: fit scale is baked before the face settles
- confidence: sure

## Owner-supplied textures bypass the owner's draw notification
- where: packages/renderer/src/textures/registerTexture.ts:97 (getTexture)
- scenario: A texture owner implements entry to supply a weakly held image and touched to update its eviction bookkeeping or swap in a newer raster. The first lookup after entry starts answering, and every subsequent successful direct lookup, return before touched runs. The same hook runs when the owner serves a registered texture, even though both paths have found a texture about to be drawn.
- evidence: read
- severity: low
- fix: packages/renderer/src/textures/registerTexture.test.ts
- size: function
- cause: early return bypasses the lookup notification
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
<!-- done: 3 findings, files read: 16 -->
