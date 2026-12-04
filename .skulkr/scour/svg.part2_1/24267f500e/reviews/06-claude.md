## A hidden `<text>` whose only visible run is a `<textPath>` (or a tspan inside one, or inside an `<a>`) is dropped whole
- where: packages/svg/src/hiddenElement.ts:22 (showsRun)
- scenario: `<text visibility="hidden"><textPath href="#p" visibility="visible">label</textPath></text>`. `showsRun` only walks `tspan` children, so it never looks at the `<textPath>` (or a `<tspan>` under a `<textPath>` or `<a>`), reports no visible run, and `isHiddenElement` returns true: the text is dropped. A browser draws "label" on the path.
- evidence: read
- severity: low
- fix: packages/svg/src/hiddenElement.ts
- size: line
- cause: run walk limited to `tspan` children
- confidence: sure

## Media features that browsers know (`prefers-contrast`, `forced-colors`, `color-gamut`, `dynamic-range`, `scripting`, `inverted-colors`, `prefers-reduced-transparency`, `grid`, `overflow-block`) are read as unknown, so `not (…)` over one never matches
- where: packages/svg/src/media.ts:118 (FEATURES), packages/svg/src/media.ts:205 (evaluateFeature)
- scenario: a stylesheet with `@media not (prefers-contrast: more) { … }` or `@media (color-gamut: srgb) { … }`. `getOwn(FEATURES, …)` misses, the test is unknown (`null`), and `evaluateMediaQuery` returns false, so the rule is skipped. A browser on an ordinary screen applies both: `prefers-contrast` is `no-preference`, `color-gamut` is `srgb`, and `forced-colors` is `none`. `SvgMediaEnvironment` has no field for any of them, so a caller can't override the answer either.
- evidence: read
- severity: low
- fix: packages/svg/src/media.ts
- size: function
- cause: feature table missing Media Queries 5 and common Media Queries 4 features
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

<!-- done: 2 findings, files read: 14 -->
