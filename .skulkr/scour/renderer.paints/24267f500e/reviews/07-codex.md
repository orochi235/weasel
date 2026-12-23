## Disposing a repeated draw-kind entry drops programs still held by its earlier registration
- where: packages/renderer/src/paintKinds.ts:93 (registerPaintDrawKind)
- scenario: Register entry A for kind k with shader p, override it with B for k with shader q, then register the same A object again. Dispose the newest registration. B becomes live and the original A remains underneath, but releasePrograms removes A's only hold of p. A different kind can now claim p with different source. Disposing B then exposes A and throws while restoring p, leaving A live with the other kind's shader.
- evidence: read
- severity: medium
- size: design
- cause: shader ownership keyed by entry object instead of registration lifetime
- confidence: sure

## A draw kind with just one frame converter typechecks and fails registration
- where: packages/renderer/src/paintKinds.ts:77 (registerPaintDrawKind)
- scenario: A plugin declares a PaintDrawKind with a bounds-to-local conversion and no inverse, then passes it to registerPaintDrawKind or returns it from a lazy loader. The two independent optional methods accept the declaration, but registration throws and the lazy paint never becomes drawable. The paired requirement can be enforced on the declaration.
- evidence: read
- severity: low
- fix: packages/renderer/src/paintKindTypes.ts
- size: design
- cause: paired converter methods declared independently optional
- confidence: sure

## A shader using both adjusted and raw fragment coordinates can be retained
- where: packages/renderer/src/paintedBounds.ts:94 (glslRawFragPosition), packages/renderer/src/paintedBounds.ts:101 (wgslRawFragPosition)
- scenario: A fragment shader uses coordinates corrected by the kit's origin for its main pattern and also uses raw fragment coordinates for a screen-space dither. The presence of the origin identifier anywhere in the shader classifies both reads as corrected. The retained renderer can bake the shader into an offset surface, where the raw dither samples a different pixel grid than it does in a direct draw.
- evidence: read
- severity: medium
- size: design
- cause: origin detection works per shader instead of per position use
- confidence: sure

## Built-in pattern factories let an extra kind field select a different pattern
- where: packages/renderer/src/patterns/patterns-builtin.ts:39 (hatch)
- scenario: Reuse a stored crosshatch tile spec as hatch(spec) to preview a switch to single-direction hatch. The spec is structurally assignable to HatchParams, but its kind is spread over the factory's discriminator and the resulting texture still has both directions. Crosshatch, dots, and chunks use the same field order.
- evidence: read
- severity: low
- size: line
- cause: params spread after factory discriminator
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

<!-- done: 4 findings, files read: 10 -->
