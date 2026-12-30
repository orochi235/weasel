## Warming a paint kind can succeed after its loader fails
- where: packages/renderer/src/paintKinds.ts:286 (waitForKinds)
- scenario: A typed loader runs `async () => { await Promise.reject(); return entry; }`. The rejection handler passes undefined to finish, which resolves warmPaintKinds even though the kind was never registered and the first frame draws blank.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: undefined doubles as a success sentinel
- confidence: sure

## A dormant fallback can expose a conflicting shader during override teardown
- where: packages/renderer/src/paintKinds.ts:93 (registerPaintDrawKind)
- scenario: Register kind A using program q, then register its fallback using p with different source from an already registered kind B. Fallback registration succeeds without checking p. Removing the override exposes the fallback before holdPrograms throws on the collision. A's fallback can now bind B's p and draw the wrong shader. The conflict should have been caught before accepting the fallback.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: deferred conflict checks on a published fallback
- confidence: sure

## Failed WGSL assembly can leave an earlier shader registered
- where: packages/renderer/src/paintKinds.ts:44 (holdPrograms)
- scenario: Register a kind with two previously unused program ids. The first source is valid. For the second, an author switching to a whole WGSL module leaves the old separate vert field in place. Because neither id exists yet, the preflight never assembles either source. The write loop registers the first program, then assembly throws on the second. The kind is removed but the first program remains registered without a release recorded in PROGRAMS_HELD, and can block later registrations.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: assembly repeated during publication instead of completed during preflight
- confidence: sure

## Ordinary WGSL paint functions are treated as raw fragment-position readers
- where: packages/renderer/src/paintedBounds.ts:174 (paintReadsRawPosition)
- scenario: Register a WGSL paint with `fn fragment(in: PaintVaryings) -> vec4f { return vec4f(1.0); }` and draw it repeatedly inside an unchanged retained group. The registered shader is already wrapped by assemblePaintWgsl. The generated entry takes PaintVaryings, which declares a builtin position, so wgslRawFragPosition classifies it as raw and retained.ts declines the surface every frame. The same test would reject a function explicitly subtracting kit.fragOrigin. The generated entry's input declaration should not override what the paint function actually reads.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgsl/paintPrelude.ts
- size: function
- cause: generated entry point mistaken for consumer-authored whole module
- confidence: sure

## An isolated group offsets raw GLSL fragment coordinates in registered path paints
- where: packages/renderer/src/paintedBounds.ts:64 (commandBox)
- scenario: Put a rectangle at x=100 in a group with isolate enabled, with a registered GLSL fill that uses raw gl_FragCoord.x to draw a two-color split at x=120. commandBox bounds it as an ordinary path, so effectsWindow allocates a local window starting near the rectangle. The shader reads positions relative to that window and the split moves or disappears. The same shader used as a shader command triggers the raw-position check in shaderBox. Isolation needs to preserve the original framebuffer coordinates for registered paints too.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/groupEffects.ts
- size: function
- cause: offscreen bounds omit the raw-position check for paints
- confidence: sure

## Files read

packages/renderer/src/paintKindTypes.ts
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

<!-- done: 5 findings, files read: 11 -->
