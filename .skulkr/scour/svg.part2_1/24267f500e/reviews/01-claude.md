## A container with a zero-width stroke lets an ancestor's stroke reach its `'inherit'` children on export
- where: packages/svg/src/kitInherits.ts:57 (markInherits), also :41 (groupPaintFromKit)
- scenario: group A has stroke `{ paint: solid red, width: 2 }`; child container B has its own stroke `{ paint: solid blue, width: 0 }`; leaf L under B has `stroke: 'inherit'`. In the kit L draws no stroke (B's width is 0). On export `svgStrokeFromKit` returns `undefined` for B, so B's `<g>` writes no stroke attributes, but `markInherits` still marks L `inherits.stroke` because `carries(up.stroke)` only checks that the paint is solid. `fitLeafXml` then drops L's stroke attributes, so in SVG L inherits A's red 2-wide stroke through B. The same applies to a nested container C under B with `stroke: 'inherit'` via `groupPaintFromKit`. What should happen: L is marked as inheriting only when the group above actually writes that stroke, or it writes its own `stroke="none"`.
- evidence: read (kitPaint.ts svgStrokeFromKit returns undefined when width ≤ 0; fromKit.ts:349–369 passes `up`/`below` straight to these functions)
- severity: medium
- fix: packages/svg/src/kitInherits.ts
- size: line
- cause: `carries` tests the paint kind, not whether the group writes the stroke
- confidence: likely

## A path's private `wzl:d` wins over its `d` even after another editor changes `d`
- where: packages/svg/src/lowerLeaf.ts:87 (shapeGeometry)
- scenario: export an arrow from weasel (the shaft gets `wzl:d` holding the authored path and a cut-back `d`), open it in an editor that keeps foreign-namespace attributes (Inkscape keeps them), move or reshape the path, save, and import it again. `shapeGeometry` reads `wzl:d` first, so the imported path is the original geometry and the edit is silently lost. What should happen: `wzl:d` is used only while `d` is still the cut-back the serializer wrote (or the edit is detected some other way), and otherwise the `d` wins.
- evidence: read
- severity: medium
- fix: packages/svg/src/lowerLeaf.ts, packages/svg/src/seatedHeads.ts
- size: function
- cause: stale private attribute takes priority unconditionally
- confidence: likely

## A hidden `<text>` whose visible run sits in a `<textPath>` or `<a>` is dropped
- where: packages/svg/src/hiddenElement.ts:22 (showsRun)
- scenario: `<text visibility="hidden"><textPath href="#p" visibility="visible">label</textPath></text>`, or a visible `<tspan>` wrapped in an `<a>` inside the text. `showsRun` only walks `tspan` children, so `isHiddenElement` returns true and the whole text is dropped, while SVG draws the visible run. What should happen: `textPath` and `a` count as run containers too.
- evidence: read
- severity: low
- size: line
- cause: tag filter lists only tspan
- confidence: likely

## Media features in everyday use (`forced-colors`, `prefers-contrast`, `color-gamut`, `scripting`, …) are always unknown, so their negations never match
- where: packages/svg/src/media.ts:115 (FEATURES)
- scenario: a stylesheet with `@media (forced-colors: none) { … }` or `@media not (prefers-contrast: more) { … }`. Both are unknown features, so `evaluateFeature` returns `null` and the rules never apply, though under the default environment (no forced colors, no contrast preference) both should match. What should happen: these features answer from the environment, defaulting to `none` / `no-preference`.
- evidence: read
- severity: low
- fix: packages/svg/src/media.ts
- size: function
- cause: feature table missing MQ5 features
- confidence: sure

## Files read
packages/svg/src/groupBox.ts
packages/svg/src/groupPaint.ts
packages/svg/src/groupPaintXml.ts
packages/svg/src/hiddenElement.ts
packages/svg/src/hugeStrokeBounds.bench.ts
packages/svg/src/index.ts
packages/svg/src/internal.ts
packages/svg/src/kitInherits.ts
packages/svg/src/kitPaint.ts
packages/svg/src/laidLines.ts
packages/svg/src/lengths.ts
packages/svg/src/lowerLeaf.ts
packages/svg/src/markerDefs.ts
packages/svg/src/media.ts

<!-- done: 4 findings, files read: 14 -->
