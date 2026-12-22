## A failed lazy loader stays failed after it is overridden and uncovered
- where: packages/renderer/src/paintKinds.ts:178 (registerPaintDrawKindLoader)
- scenario: A lazy import rejects, then a temporary loader for the same kind is installed and disposed. The documented next lookup should load the original again, but the original has no drop callback and retains its rejected started promise. Warming the kind still rejects and lookups never try the original import again.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: restart state cleared only for landed loaders
- confidence: sure

## Warming a list with an unknown kind can leave an unhandled rejection
- where: packages/renderer/src/paintKinds.ts:261 (warmPaintKinds)
- scenario: Warm a list with a lazy import first and an unknown kind second. The caller catches the returned unknown-kind rejection. If the import fails, the started load has no rejection handler because the early return bypassed Promise.all, so the host reports a separate unhandled rejection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: early return abandons started promises
- confidence: sure

## Overriding a paint kind can erase an independent shader registration
- where: packages/renderer/src/paintKinds.ts:50 (holdPrograms)
- scenario: Register shader P with source X through registerProgram, then register a paint kind that shares P with exactly X. Override that kind with a version declaring source Y for P. The ownership check permits replacement because the first kind holds X, and the program registry's replace discards the original holding, including registerProgram's share. Dispose both paint registrations and a standalone shader command that used P now has no program, although its independent registration was never removed.
- evidence: read
- severity: medium
- fix: packages/registry/src/extensionRegistry.ts
- size: design
- cause: program replacement discards shared ownership
- confidence: sure

## A GLSL comment can let a position-dependent shader enter a retained surface
- where: packages/renderer/src/paintedBounds.ts:93 (glslRawFragPosition)
- scenario: A fragment colors pixels from gl_FragCoord.x and contains a comment such as “TODO use u_fragOrigin for this stripe.” The comment satisfies the origin check, so holdsRawFragShader permits retention and shaderBox permits a tight offset surface. The stripe phase changes because gl_FragCoord now starts at that surface's corner. The shader should draw directly under the documented raw-coordinate rule.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: GLSL token checks include comments
- confidence: sure

## A WGSL fragment taking builtin position directly can enter a retained surface
- where: packages/renderer/src/paintedBounds.ts:98 (wgslRawFragPosition)
- scenario: Register a complete WGSL module with weasel_vs and weasel_fs entry points and a fragment parameter @builtin(position) pixel: vec4f. Color a stripe from pixel.x. shaderBox recognizes the complete module as unbounded, but holdsRawFragShader sees no member access named position and allows retention anyway. The stripe then reads coordinates of each retained tile instead of the original target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: position detection assumes the kit varying member
- confidence: sure

## A subpixel tile can return null under the documented success conditions
- where: packages/renderer/src/patterns/index.ts:27 (createTilePattern)
- scenario: A caller passes size 0.4 for a tile scaled below one pixel and has working OffscreenCanvas and 2D support. The documented rounding yields zero and rasterizeTile returns null before acquiring a canvas. The public contract says null is returned only for unavailable canvas support, so a caller treating null as a capability check gets the wrong diagnosis.
- evidence: read
- severity: low
- fix:
- size: line
- cause: documentation omits sizes rounding below one pixel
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

<!-- done: 6 findings, files read: 10 -->
