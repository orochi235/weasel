# lottie — blind review findings

## A layer's start time (`st`) is never applied to its own keys, so a layer slid along the timeline plays its animation at the wrong frames
- where: packages/lottie/src/read/layers.ts:155 (compOf), also :63 (remapped) and :46 (started)
- scenario: a shape layer with `st: 30`, `ip: 30`, `op: 90` and a position keyed at `t: 0` → `t: 20`. A layer slid in After Effects exports like this. lottie-web reads every property at `comp.renderedFrame - offsetTime`, with `offsetTime = layer.st`, so the move runs from comp frame 30 to frame 50. The import keys it at 0 to 333 ms on the composition clock, so the move is over before the layer's window opens at frame 30, and the layer shows only its end pose. The same goes for a precomposition layer's own transform and opacity keys, which go into `own` unshifted (only the inner composition is shifted, by `started`), and for time-remap keys: `remapped` places the timeline at `first.t` and ignores `st`. The module header says "a layer's own keys are on its composition's clock", but lottie-web does not play them that way. No test in packages/lottie keys a layer with a nonzero `st`.
- evidence: read
- severity: medium
- fix: packages/lottie/src/read/layers.ts
- size: function
- cause: layer st offset applied only to precomp children
- confidence: likely

## A trim whose start passes its end gets its rest edges swapped but not its tracks
- where: packages/lottie/src/read/shapes.ts:96 (trimFor)
- scenario: a trim with `s` keyed 0 → 100 and `e` held at 50. lottie-web draws from the lesser edge to the greater, so once `s` passes 50 it draws the span from 50 to `s`. The code reorders only the rest values (`Math.min`/`Math.max`). The `trim.start`/`trim.end` tracks still carry `s` and `e` as written, so once start > end the SVG trim draws nothing, while Lottie draws the span between them. The reader handles the crossing one way at rest and another way while playing, and nothing warns about it. writer.ts's `trimOf` warns about the mirror case.
- evidence: read
- severity: low
- size: function
- cause: edge swap applied to rest only
- confidence: likely

## A still part that cannot be inverted (a static scale of 0) still feeds the matrices the binder lowers against
- where: packages/lottie/src/read/transform.ts:133 (chainOf, flush)
- scenario: a layer or group with a static scale `[0, 0]` and a moving path or moving transform inside it. `chainOf` replaces a non-invertible *moving* part with its neutral value because the binder inverts `above`. A non-invertible *still* part is multiplied into `ctm` anyway (`flush`), so the `above` recorded in `ctx.transforms`, and the `matrix` that shapes.ts records in `ctx.shapes`, come out singular. Lowering against them yields NaN or Infinity geometry, where the guard for moving parts exists to prevent exactly that.
- evidence: read
- severity: low
- size: function
- cause: invertibility guard only on moving parts
- confidence: likely

## writeLottie silently writes a screen-space stroke width as a world width
- where: packages/lottie/src/write.ts:104 (strokeOf)
- scenario: a path whose stroke has `width: { px: 2 }`, a width that does not scale with the view. The writer emits `w: 2` in layer coordinates, which scales with the animation's canvas, and the change is not added to the `dropped` warning list. The option is lost with no warning, whereas every other lost stroke feature (dashes, markers, varying width, alignment) is reported through `strokeLossWarning`.
- evidence: read
- severity: low
- size: line
- cause: non-scaling width not in dropped list
- confidence: sure

## Files read
packages/lottie/src/index.ts
packages/lottie/src/keyframes.ts
packages/lottie/src/play.fixture.ts
packages/lottie/src/read.ts
packages/lottie/src/read/context.ts
packages/lottie/src/read/geometry.ts
packages/lottie/src/read/json.ts
packages/lottie/src/read/keys.ts
packages/lottie/src/read/layers.ts
packages/lottie/src/read/shapes.ts
packages/lottie/src/read/styles.ts
packages/lottie/src/read/transform.ts
packages/lottie/src/shape.ts
packages/lottie/src/types.ts
packages/lottie/src/write.ts

<!-- done: 4 findings, files read: 15 -->
