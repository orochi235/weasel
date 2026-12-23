## Nested effects can erase an enclosing clip from the cull oracle
- where: packages/renderer/src/cullTree.fixture.ts:177 (paintsInside)
- scenario: Put a plain group clipped to x=0–10 inside a zero-reach effects group. Inside the plain group, nest two more zero-reach effects groups and put a filled rectangle at x=100–110 in the innermost group. The middle effect moves the plain group's clip to outer and clears clips. The innermost effect replaces outer with the empty within array. For a view over the rectangle the oracle demands that the top group survive, while the cull correctly drops its empty clipped bound. The overwrite expands the claimed region in this arrangement.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: enclosing output clip discarded at second effect boundary
- confidence: sure

## A failed context restore leaves newly allocated GPU resources live
- where: packages/renderer/src/contextResources.ts:160 (restore)
- scenario: Restore a lost WebGL context, then fail to allocate the new white texture after rebuilding the batch program, shared quad, and draw batch. The catch only abandons the image cache. The renderer stays marked lost and retains the successful allocations until disposal, and another rebuild can overwrite their references. Failed restore should release the allocations made on that attempt.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: nontransactional context rebuild
- confidence: sure

## A faint blurred shadow can round away on every layer
- where: packages/renderer/src/dropShadow.ts:84 (dropShadowCommand)
- scenario: Draw a 100×100 box's shadow with blur 8 and color #00000003 into an isolated group on WebGPU. Each of its seven fills contributes about 0.43 of an 8-bit alpha step. On the group's rgba8unorm attachment each fill blends against the zero alpha left by the previous one and rounds back to zero, so even its interior vanishes. The interior should reach the requested three alpha steps.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: color opacity applied before each quantized blend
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

<!-- done: 3 findings, files read: 8 -->
