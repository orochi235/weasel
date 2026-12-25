## Retained pose commands keep synthesized small caps after the requested face loads
- where: packages/renderer/src/textCommand.ts:135 (textCommandFromPose)
- scenario: Build a command for a pose containing "Hello" with small caps while its requested face is loading, then draw the same command after the face loads with native small caps. Layout can refresh the face, but the command keeps the already-uppercased text and synthetic size map. A fresh layoutTextPose for that pose resolves native small caps instead. The retained command should follow the same resolution.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textRuns.ts
- size: function
- cause: pose builder skips recording authored runs
- confidence: sure

## Moving a standalone text command directly leaves its culling box at the old position
- where: packages/renderer/src/textBounds.ts:169 (settledTextBox)
- scenario: Render a standalone line at x = -500 so a viewport starting at x = 0 measures and rejects it. Then set the command's writable x to -10, so its anchor remains outside but most of the line now crosses into view. Drawing uses the new x, while culling still uses the box at -500 and drops the command. Moving a standalone command should move its culling box too.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cached absolute box ignores direct command movement
- confidence: sure

## Reloading a registered image leaves retained shader output stale
- where: packages/renderer/src/textures/registerTexture.ts:133 (registerTexture)
- scenario: Register a loaded HTMLImageElement as a shader uniform and render the shader in a retained group. Change the same element's src, wait for its load event, and render again with the existing handle and children. A fresh draw can detect the changed image at texture upload, but the retained surface is reused because the load never changes the texture registry version. The retained shader should show the replacement image too.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textures/imageLoadCount.ts, packages/renderer/src/retain/retainStamp.ts
- size: design
- cause: mutable registered image content omitted from retained invalidation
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
