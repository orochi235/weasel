## Pose commands keep provisional small caps and script metrics after the font loads
- where: packages/renderer/src/textCommand.ts:135 (textCommandFromPose)
- scenario: Build a reusable text pose command with small caps while its requested face is loading, then draw the same command after a face with native small caps registers. The pose path has already synthesized uppercase letters and per-character sizes and never records the authored runs, so refreshRuns cannot restore the original text and native feature. A fresh layoutTextPose for the same pose uses the new face's native small caps. Superscript size and rise chosen while loading can likewise remain stale.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textRuns.ts
- size: design
- cause: pose command bypasses face-dependent run refresh
- confidence: sure

## A transient tile rasterization failure permanently drops a text paint
- where: packages/renderer/src/textPaints.ts:18 (paintsResolved)
- scenario: Build a fixed-size text command or text pose with a hatch fill during a transient tile rasterization failure, such as an unavailable 2D context. commandFill returns null and overwrites the run's paint. The texture owner can later retry successfully and publish the texture, but a redraw of this command still has no paint or texture handle. Measured commands can also stay blank because their refresh watches font and text-engine generations, which a texture retry does not change.
- evidence: read
- severity: medium
- fix: packages/renderer/src/patterns/resolveSpec.ts
- size: design
- cause: retryable texture failure discards the paint reference
- confidence: sure

## A texture owner cannot refresh its directly supplied entry on touch
- where: packages/renderer/src/textures/registerTexture.ts:94 (getTexture)
- scenario: A texture owner supplies its current bitmap via entry and uses touched to replace that bitmap on the next draw after its backing content changes. Both callbacks fit TextureIdOwner, whose touch contract says the lookup reads the replacement after calling touched. If entry returns a bitmap, getTexture returns immediately without calling touched, so every draw keeps the old bitmap. The callback works for an owner serving the same entry through the registry.
- evidence: read
- severity: low
- size: function
- cause: direct entries bypass the touch hook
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
