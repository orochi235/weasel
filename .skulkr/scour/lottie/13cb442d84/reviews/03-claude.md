# Findings: lottie

## A layer's start time (`st`) is not applied to its own keyframes
- where: packages/lottie/src/read/layers.ts:155 (compOf)
- scenario: a shape layer with `st: 30`, `ip: 30`, whose position keys run from `t: 0` to `t: 20`. lottie-web reads every layer property at `comp frame − st` (`KeyframedValueProperty.offsetTime = elem.data.st`), so the move plays over comp frames 30–50. The reader puts the layer's `chainOf`, opacity and shape/style tracks on the composition's clock, so the move plays over frames 0–20, which falls before the layer's window, and the layer appears already at its end pose. The same applies to a precomposition layer's own transform and opacity (only its *contents* are started at `st`, in `started`), to parents' transforms read through `ancestorsOf`, and to the `tm` keys read in `remapped`. Layers moved in time in After Effects export a nonzero `st`, so ordinary files reach this. The header comment ("a layer's own keys are on its composition's clock") states the wrong model.
- evidence: read (lottie-web behavior from memory of its source; no test in read.test.ts uses a nonzero `st` on a non-precomposition layer)
- severity: medium
- fix: packages/lottie/src/read/layers.ts
- size: function
- cause: layer keys not offset by `st`
- confidence: likely

## Keys at a repeated time misalign the easing of every later key in a joined or built outline
- where: packages/lottie/src/read/shapes.ts:66 (joined); packages/lottie/src/read/geometry.ts:148 (builtOutline)
- scenario: a moving outline whose keys include two at the same frame (a jump), e.g. t = 0, 10, 10, 20. `times` is deduplicated through a `Set` (0, 10, 20), but the easing is still read as `moving[0].keys[n].ease` by index into the undeduplicated list. Key 20 then takes the easing of the second key at 10, and the jump at 10 is lost. The output should keep both keys, or index the easing by time.
- evidence: read
- severity: low
- fix: packages/lottie/src/read/shapes.ts, packages/lottie/src/read/geometry.ts
- size: function
- cause: index into deduplicated times
- confidence: sure

## A trim whose start rests past its end gets swapped rest edges but unswapped tracks
- where: packages/lottie/src/read/shapes.ts:96 (trimFor)
- scenario: a trim with `s: 100` held and `e` keyed 0 → 100. The rest trim is `{start: 0, end: 1}` (min/max, as lottie-web swaps them), but the tracks still drive `trim.start` with s (1) and `trim.end` with e (0 → 1). So on its first frame the leaf jumps from the swapped rest to an inverted trim, which SVG draws as nothing, where lottie-web draws the span between the edges. No warning is given when the edges cross while moving (the wrap warning covers only still edges).
- evidence: read
- severity: low
- size: function
- cause: rest swapped, tracks not
- confidence: likely

## A trim with no `m` is read as trimming its shapes as one path
- where: packages/lottie/src/read/shapes.ts:46 (readTrim)
- scenario: a `tm` item without an `m` field, cutting two shapes. `together: item.m !== 1` makes it `true`, so the shapes are trimmed end to end as one path, with no warning. lottie-web treats any `m` other than 2 as "simultaneously", meaning each shape is trimmed on its own. The reader should treat a missing `m` as `m: 1`, which also brings the warning.
- evidence: read
- severity: low
- size: line
- cause: inverted default for `m`
- confidence: likely

## A precomposition layer's clip to its own width and height is dropped without a warning
- where: packages/lottie/src/read/layers.ts:112 (contentOf)
- scenario: a precomposition layer (`ty: 0`, `w: 100`, `h: 100`) whose asset draws a shape that reaches x = 300. lottie-web clips a precomposition layer's content to its `w` × `h` box, so nothing past 100 shows. The import draws the whole shape. Every other dropped feature is reported through `onWarn`; this one is not reported at all.
- evidence: read
- severity: low
- fix: packages/lottie/src/read/layers.ts, packages/lottie/src/read/json.ts
- size: function
- cause: precomposition bounds unread
- confidence: likely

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

<!-- done: 5 findings, files read: 15 -->
