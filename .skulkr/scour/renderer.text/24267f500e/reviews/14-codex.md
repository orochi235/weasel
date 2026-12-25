## Pose commands keep simulated small capitals after the font arrives
- where: packages/renderer/src/textCommand.ts:135 (textCommandFromPose)
- scenario: Build and retain a pose command with small caps while its font is loading. When a face with native small capitals registers, layoutTextPose resolves the original lowercase text with the face's small-cap feature. The retained command still draws the synthesized uppercase text at reduced sizes because its runs have no authored input for refreshRuns to revisit. A command built with textCommandFromRuns refreshes on the same face change.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textRuns.ts
- size: design
- cause: pose builder omits face-dependent run refresh
- confidence: sure

## Adjacent fractional tiles can leave an uncovered device column near the canvas origin
- where: packages/renderer/src/targetRect.ts:27 (deviceRectFor)
- scenario: At DPR 2, tile a horizontally scrolled view so a clipped tile starts at x = -31.8 CSS pixels with width 32.05 and the next tile starts at the independently positioned x = 0.25. Their shared edge is 0.5 device pixels. The sum on the first tile lands several ulps below the tie and rounds to 0, while the next tile's left edge rounds to 1, leaving device column 0 uncovered.
- evidence: read
- severity: low
- size: function
- cause: tie tolerance uses the result magnitude after cancellation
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

<!-- done: 2 findings, files read: 16 -->
