## Overriding a failed paint loader leaves its rejection cached after restoration
- where: packages/renderer/src/paintKinds.ts:178 (registerPaintDrawKindLoader)
- scenario: A lazy import fails transiently, then an application installs a replacement loader for the same id and later disposes it. The original loader has no disposer, so installing the replacement never clears its settled promise. The next lookup or warm-up reuses the original rejection instead of loading again as documented.
- evidence: read
- severity: medium
- size: function
- cause: loader reset depends on successful registration
- confidence: sure

## Warming an unknown paint kind can leave an earlier rejection unhandled
- where: packages/renderer/src/paintKinds.ts:262 (warmPaintKinds)
- scenario: Warm a list from a document with a known lazy paint first and an unknown kind second. Catching the returned unknown-kind error does not catch a later import failure for the first kind, because the loop returns before attaching Promise.all to the promise it started.
- evidence: read
- severity: medium
- size: function
- cause: early return abandons started promises
- confidence: sure

## Retained WGSL shaders can restart fragment coordinates at each tile
- where: packages/renderer/src/paintedBounds.ts:98 (wgslRawFragPosition)
- scenario: A registered whole-module WGSL shader takes a fragment parameter declared as @builtin(position) pixel and uses pixel.x to draw screen-aligned bands. The detector looks for a struct member named position, so it allows the retained scratch path and the bands restart at each tile's buffer origin instead of using drawing-buffer coordinates.
- evidence: read
- severity: medium
- size: function
- cause: position detection only recognizes the prelude's varying spelling
- confidence: sure

## An origin mention can incorrectly make a raw GLSL shader eligible for cropped rendering
- where: packages/renderer/src/paintedBounds.ts:93 (glslRawFragPosition)
- scenario: A fragment computes its color from gl_FragCoord.x and keeps a comment about u_fragOrigin or an unused declaration of that uniform. Both bounds and retained rendering treat the shader as origin-adjusted, so it reads scratch-buffer coordinates and shifts its pattern relative to direct rendering.
- evidence: read
- severity: medium
- size: function
- cause: token presence stands in for coordinate adjustment
- confidence: sure

## A paint kind override discards an independent registration of its original shader
- where: packages/renderer/src/paintKinds.ts:50 (holdPrograms)
- scenario: An application registers program P independently and registers a paint kind that shares P's identical source. A temporary override of that kind supplies a different source for P. The replacement invalidates both original program holds. Disposing the override briefly removes P and restores it with only the original kind's hold. Disposing the original kind then removes P even though the application's independent registration is still live.
- evidence: read
- severity: medium
- fix: packages/registry/src/extensionRegistry.ts
- size: design
- cause: destructive program replacement discards shared ownership
- confidence: sure

## Disposing a loader during its registration leaves the loaded kind installed
- where: packages/renderer/src/paintKinds.ts:226 (land)
- scenario: An application subscribes to paintDrawKindRegistry and disposes its lazy loader once the kind appears, for example when a pending plugin activation is no longer wanted. The registry notifies synchronously inside loader.register. The disposer sees no loader.drop yet, and land stores the disposer after the loader is gone. The kind stays installed, along with its program holds.
- evidence: read
- severity: medium
- size: function
- cause: registration disposer published after synchronous notification
- confidence: sure

## The tile factory's documented failure conditions omit sizes that round to zero
- where: packages/renderer/src/patterns/index.ts:28 (createTilePattern)
- scenario: A zoom-dependent pattern passes a positive size of 0.4 canvas pixels. Even with an available OffscreenCanvas and 2D context, the function returns null without invoking draw. Its public documentation says null only means the canvas or context could not be acquired, so a caller following that contract cannot distinguish the unsupported size from missing canvas support.
- evidence: read
- severity: low
- size: line
- cause: incomplete public return contract
- confidence: sure

## Files read

packages/renderer/src/paintKinds.ts
packages/renderer/src/paintResources.ts
packages/renderer/src/paintScratch.ts
packages/renderer/src/paintToLocalUnits.ts
packages/renderer/src/paintedBounds.ts
packages/renderer/src/patterns-builtin.ts
packages/renderer/src/patterns/commandPaint.ts
packages/renderer/src/patterns/imagePatternId.ts
packages/renderer/src/patterns/index.ts
packages/renderer/src/patterns/patterns-builtin.ts

<!-- done: 7 findings, files read: 10 -->
