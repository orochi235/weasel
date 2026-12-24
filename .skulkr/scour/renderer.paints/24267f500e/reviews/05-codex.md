## Disposing one registration drops shader ownership for a second registration of the same entry
- where: packages/renderer/src/paintKinds.ts:91 (registerPaintDrawKind)
- scenario: Register draw entry A twice with the same object, then override it with entry B of the same kind using a different shader ID. Dispose one A registration while B is live. A's shader hold is released even though the other A registration is still stacked. Another kind can now claim A's shader ID with incompatible source. Disposing B then exposes A and throws while restoring its shader, leaving A live with the other kind's program.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintKinds.ts
- size: design
- cause: shader holds are keyed by entry identity while registrations have separate lifetimes
- confidence: sure

## Warming a replaced loader still waits on the displaced request
- where: packages/renderer/src/paintKinds.ts:205 (startLoad)
- scenario: Start warming a paint kind whose lazy import is slow or pending indefinitely. Replace its loader with an already available module and call getPaintDrawKind to start that one. The replacement registers and draws, but the original warmPaintKinds promise remains pending until the displaced import settles because handOn runs only in that import's settlement callbacks. A caller gating its first frame on warming can hang after the kind is ready.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintKinds.ts
- size: design
- cause: warm-up waiters follow an individual import promise
- confidence: sure

## Paint kind registration types admit a conversion pair that registration rejects
- where: packages/renderer/src/paintKinds.ts:77 (registerPaintDrawKind)
- scenario: An extension author adds toLocalUnits to a valid draw kind and calls registerPaintDrawKind with the resulting object. The declaration accepts it because each conversion is optional independently, but registration throws for the missing toBoundsUnits. The declared input should require both conversions or neither.
- evidence: read
- severity: low
- fix: packages/renderer/src/paintKindTypes.ts
- size: design
- cause: dependent callbacks declared independently optional
- confidence: sure

## Shader bounds can describe a replacement the renderer failed to compile
- where: packages/renderer/src/paintedBounds.ts:78 (shaderBox)
- scenario: Draw a shader with a custom GLSL vertex stage that spreads the quad outside cmd.bounds. Hot-replace it with a default-vertex program whose fragment has a compile error. CustomPrograms can keep drawing the old vertices, but shaderBox reads the latest registered source and returns the narrower cmd.bounds. A containing effects group can crop those working pixels or be culled before it draws.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/CustomPrograms.ts, packages/renderer/src/draw/groupEffects.ts, packages/renderer/src/retain/contentBounds.ts
- size: design
- cause: bounds read registered source while drawing can use a compiled predecessor
- confidence: sure

## One corrected position read masks a raw position read in the same shader
- where: packages/renderer/src/paintedBounds.ts:94 (glslRawFragPosition), packages/renderer/src/paintedBounds.ts:101 (wgslRawFragPosition)
- scenario: In a shader with a default vertex stage, use gl_FragCoord.xy - u_fragOrigin to position a motif and gl_FragCoord.y independently for a scanline in its color. The origin token makes the shader pass holdsRawFragShader, so a retained group can draw it into a shifted scratch viewport and shift or restart the scanlines. The wrapped WGSL check has the same issue when in.position and kit.fragOrigin are used for one calculation but in.position is also used raw.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintedBounds.ts
- size: function
- cause: origin reference anywhere in the fragment is treated as correcting every position use
- confidence: sure

## A built-in pattern factory can generate a different kind from its name
- where: packages/renderer/src/patterns/patterns-builtin.ts:39 (hatch), packages/renderer/src/patterns/patterns-builtin.ts:51 (crosshatch), packages/renderer/src/patterns/patterns-builtin.ts:63 (dots), packages/renderer/src/patterns/patterns-builtin.ts:83 (chunks)
- scenario: A pattern picker passes its current dots TilePatternSpec as shared color and size options to hatch to preview switching the current pattern. That call typechecks through structural compatibility. Spreading the options after the factory's kind overwrites hatch with dots and gives the picker a dot texture in the hatch slot.
- evidence: read
- severity: low
- fix: packages/renderer/src/patterns/patterns-builtin.ts
- size: line
- cause: factory discriminator can be overwritten by the option spread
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
