## A leaf that inherits a container's zero-width stroke is marked `inherits.stroke`, so it picks up a stroke from a group further up
- where: packages/svg/src/kitInherits.ts:24 (carries / markInherits, groupPaintFromKit)
- scenario: grandparent container stroke `{paint: red, width: 2}`; parent container stroke `{paint: solid, width: 0}` (its own, not inherit); leaf stroke `'inherit'`. `paintBelow` gives the leaf `up.stroke = {red-ish solid, width 0}`; `carries(up.stroke)` only checks `isSolidPaint`, so `markInherits` sets `inherits.stroke` on the leaf. But `groupPaintFromKit` writes the parent `<g>` with no stroke at all (`svgStrokeFromKit` returns `undefined` for width ≤ 0), so the parent `<g>` emits no `stroke`/`stroke-width` and SVG's cascade carries the grandparent's `stroke="red" stroke-width="2"` through it; `fitLeafXml` drops the leaf's stroke attributes and states no reset for them (they are in `dropped`). The exported leaf draws a 2-wide red stroke where the kit draws none. Same for a parent whose own stroke paint is solid but whose width is a `{px: 0}` screen length.
- evidence: read
- severity: medium
- fix: packages/svg/src/kitInherits.ts
- size: line
- cause: `carries` tests the paint's kind, not whether the group actually writes that stroke
- confidence: likely

## A group's `fill="currentColor"` is resolved at the group, so a child that sets its own `color` is imported as inheriting the group's resolved color
- where: packages/svg/src/groupPaint.ts:24 (setsFill / inheritsFrom, groupPaint)
- scenario: `<g fill="currentColor" color="red"><rect color="blue" .../></g>`. `groupPaint` reads the group's fill through `readPaint`, which resolves `currentColor` against the group's `color` → `#ff0000`. The rect sets neither `fill` nor `fill-opacity`, so `inheritsFrom` marks it `inherits.fill` and it imports as `'inherit'` → red. In SVG/CSS `currentColor` inherits as the keyword and resolves at each element, so the browser draws the rect blue. Same for `stroke="currentColor"`, and for a nested `<svg>` via `viewportPaintFrom`.
- evidence: read (readPaint.ts:16 resolves currentColor against the style passed in, the group's)
- severity: low
- fix: packages/svg/src/groupPaint.ts
- size: function
- cause: `color` on the child not counted as setting a currentColor paint
- confidence: likely

## `@media` features in common modern use (`prefers-contrast`, `forced-colors`, `color-gamut`, `scripting`, …) are unknown, so a query using them never matches, even under `not`
- where: packages/svg/src/media.ts:116 (FEATURES)
- scenario: an SVG stylesheet with `@media not (forced-colors: active) { … }` or `@media (prefers-contrast: no-preference) { … }`: `evaluateFeature` finds no entry, returns unknown, and `evaluateMediaQuery` treats it as not matching, so the rules are dropped; a browser rendering the default environment (no forced colors, no contrast preference) applies them. `SvgMediaEnvironment` has no field to answer these.
- evidence: read
- severity: low
- fix: packages/svg/src/media.ts
- size: function
- cause: feature table missing MQ5 features in wide use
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

<!-- done: 3 findings, files read: 14 -->
