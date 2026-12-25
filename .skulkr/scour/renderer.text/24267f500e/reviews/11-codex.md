## Pose commands keep fallback small capitals after their face loads
- where: packages/renderer/src/textCommand.ts:135 (textCommandFromPose)
- scenario: Build and keep a pose command with small caps while its font loads, then draw it after the font registers native small caps. The pose command never records its authored runs, so laidOutText cannot replace the synthesized capitals with native shaping. A fresh layoutTextPose for the same pose uses the newly registered face and can report different advances and wrap points.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textRuns.ts
- size: function
- cause: pose construction bypasses authored run tracking
- confidence: sure

## A retained text command cannot recover a tile paint after transient rasterization failure
- where: packages/renderer/src/textPaints.ts:18 (paintsResolved)
- scenario: Build a text command with a hatch fill and an explicit width and height while OffscreenCanvas temporarily cannot supply a 2D context. The command stores a null fill. The texture owner retries the tile and can later register it successfully, but drawing the same command still has no handle to use. Measured text also fails to recover on texture registration alone because its refresh key only tracks font and layout engine generations.
- evidence: read
- severity: medium
- fix: packages/renderer/src/patterns/resolveSpec.ts
- size: design
- cause: retryable paint failure discards the texture reference
- confidence: sure

## A shared canvas and its full-size tile can disagree by a device pixel
- where: packages/renderer/src/targetRect.ts:6 (bufferSide)
- scenario: Size a 100 CSS pixel canvas and give a tile the full 100 CSS pixel width at a fractional DPR of 1.005. The floating-point product falls immediately below 100.5. The canvas backing width rounds to 100 while the tile edge rounds to 101, so the viewport maps content across 101 columns and the backing buffer clips the last one.
- evidence: read
- severity: low
- size: line
- cause: canvas size and tile edges use different tie rules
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
