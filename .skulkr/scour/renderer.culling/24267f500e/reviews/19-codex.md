## The culling oracle rejects removing a child hidden by its ancestor's clip
- where: packages/renderer/src/cullTree.fixture.ts:211 (checkCull)
- scenario: In a 100×100 view, give a group a clip covering x=0–20 and children consisting of one image inside the clip and another at x=50–60. A cull can correctly keep a copy of the group with only the first image. The recursive check restarts from the whole view, decides the second image must stay, and rejects the result.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: recursive check discards the ancestor clip
- confidence: sure

## Blurring a translucent shadow changes its interior opacity under an alpha color matrix
- where: packages/renderer/src/dropShadow.ts:96 (dropShadowCommand)
- scenario: Draw a large box shadow in rgba(0,0,0,0.5) under a group color matrix that doubles alpha, then change the shadow blur from 0 to 8. A pixel deep in the shadow goes from opaque to half opaque. The hard shadow sends paint alpha 0.5 through the matrix, while the blurred shadow sends the opaque stack through the matrix and applies 0.5 afterward. The matrix should see the same shadow alpha in the fully covered interior for both blur settings.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: shadow color alpha moves across the parent color matrix
- confidence: sure

## A renderer that stays lost keeps previously drawn registered images alive
- where: packages/renderer/src/contextResources.ts:216 (contextLost)
- scenario: Draw a shader using an image from the texture registry, lose the GPU context permanently, unregister the image, and drop the app's last reference to it while keeping the renderer. The lost renderer skips future frames, so its texture cache never sweeps the unregistered id. The cache still holds the image strongly in its sources map. Context loss should forget that cache's old sources along with the image cache's records.
- evidence: read
- severity: medium
- fix: packages/renderer/src/cache/GLTextureCache.ts
- size: function
- cause: context loss drops the image cache alone
- confidence: sure

## An unavailable effect prevents a working blur from reading past the framebuffer edge
- where: packages/renderer/src/draw.ts:53 (drawGroup)
- scenario: Draw a group with the built-in blur and an effect whose program is unavailable and whose reach is unset. Place a filled rectangle just outside the canvas, within the blur's reach. The available blur causes drawGroup to open an effects surface, but it passes the unavailable effect to effectsWindow too. That effect's unknown reach pins the surface to the drawing buffer, so the rectangle never feeds the blur, even though the unavailable pass is subsequently skipped. The working blur should spread the offscreen rectangle into the canvas as it does when used alone.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/groupEffects.ts
- size: function
- cause: effect bounds include passes the renderer skips
- confidence: sure

## Files read

packages/renderer/src/contextResources.ts
packages/renderer/src/cullDrawCommands.ts
packages/renderer/src/cullTree.fixture.ts
packages/renderer/src/deviceScale.ts
packages/renderer/src/draw.ts
packages/renderer/src/drawBatch.ts
packages/renderer/src/drawStream.ts
packages/renderer/src/dropShadow.ts

<!-- done: 4 findings, files read: 8 -->
