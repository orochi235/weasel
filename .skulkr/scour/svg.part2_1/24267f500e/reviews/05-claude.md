## Media Queries 5 features in everyday use read as unknown, so a `not (…)` on one never matches
- where: packages/svg/src/media.ts:127 (FEATURES), packages/svg/src/media.ts:213 (evaluateFeature)
- scenario: a `<style>` holding `@media not (forced-colors: active) { .x { fill: red } }`, or `@media (prefers-contrast: no-preference) { … }`, or `(inverted-colors: none)`, `(dynamic-range: standard)`, `(color-gamut: srgb)`, `(scripting: enabled)`. None of these features is in `FEATURES`, so `evaluateFeature` returns `null` (unknown), which `evaluateMediaQuery` treats as never matching, `not` included. The rule is dropped, though a browser rendering the default environment (no forced colors, no contrast preference, an sRGB screen) applies it. A boolean test like `(prefers-contrast)` is answered wrong the same way.
- evidence: read
- severity: low
- fix: packages/svg/src/media.ts
- size: function
- cause: feature table stops at Media Queries 4
- confidence: sure

## A hidden `<text>` whose visible run sits in a `<textPath>` or an `<a>` is dropped whole
- where: packages/svg/src/hiddenElement.ts:22 (showsRun)
- scenario: `<text visibility="hidden"><textPath href="#p" visibility="visible">Label</textPath></text>`, or `<text visibility="hidden"><a href="…"><tspan visibility="visible">x</tspan></a></text>`. `showsRun` looks only at `tspan` children, so it finds no visible run, and `isHiddenElement` reports the text hidden and drops it. A browser draws the visible run.
- evidence: read
- severity: low
- size: line
- cause: run search limited to the `tspan` tag
- confidence: sure

## The media environment ignores a root `font-size` set in a `style` attribute when it sizes an `em` width or height
- where: packages/svg/src/media.ts:69 (mediaEnvironmentFor)
- scenario: `<svg style="font-size: 20px" width="30em" height="10em">`. `presentationAttribute(root, 'font-size')` reads only the `font-size` attribute, so the em is taken as 16px: the viewport `@media (min-width: 500px)` tests against is 480 wide instead of 600, and the rule is dropped. An inline `style` declaration does not depend on media, so reading it would not loop the way the full cascade would, and the parse's own lengths read the same root as 600 wide. The two answers disagree.
- evidence: read
- severity: low
- size: line
- cause: only the presentation attribute read, not the inline style
- confidence: likely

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

<!-- done: 3 findings, files read: 14 -->
