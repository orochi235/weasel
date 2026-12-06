## A hidden `<text>` whose visible run sits in a `<textPath>` (or an `<a>`) is dropped whole
- where: packages/svg/src/hiddenElement.ts:22 (showsRun)
- scenario: `<text visibility="hidden"><textPath href="#p" visibility="visible">Label</textPath></text>` → `showsRun` only descends into `tspan` children, so it answers false and `isHiddenElement` reports the whole `<text>` hidden; the visible text-on-a-path is never parsed. Same for a visible `<tspan>` wrapped in an `<a>` inside the text. SVG draws the run that turns itself back on, whatever text-content element carries it.
- evidence: read
- severity: low
- fix: packages/svg/src/hiddenElement.ts
- size: line
- cause: child tag test names only `tspan`
- confidence: likely

## The media environment ignores a root `font-size` set in its `style` attribute
- where: packages/svg/src/media.ts:66 (mediaEnvironmentFor)
- scenario: `<svg width="20em" height="10em" style="font-size:20px">` with `@media (min-width: 350px)` → `presentationAttribute` reads only the `font-size` attribute, so the `em` sides resolve at 16px (320 × 160) and the query fails; the document renders 400 × 200, where it should match. The comment's reason (the cascade reads this environment) holds for stylesheet rules, but an inline `style` declaration depends on no media query and could be read safely.
- evidence: read
- severity: low
- fix: packages/svg/src/media.ts
- size: line
- cause: inline style declaration not consulted for the root's em size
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

<!-- done: 2 findings, files read: 14 -->
