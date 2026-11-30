## A categorical ramp with more anchors than steps loses the whole hue search, not just the extra anchors
- where: packages/theme/src/engine/entries.ts:178 (rampColors, categorical branch)
- scenario: a categorical ramp with `steps: ['a','b','c']` and four anchors (an editor holds extra anchors mid-edit, per docs/unruled.md). rampColors reports "the ones past the last step are left out" but passes all four anchors to `categoricalRamp` → `generate`. `generate` sees `kept.length < constraints.anchors.length`, skips `searchHues` entirely, and falls back to an even ring of free hues placed with no regard to the kept anchors' hues (`Math.round(i*360/free)`), so a free swatch can land on an anchor's hue and every gate is ignored. An `infeasible-ramp` issue is also reported. Expected: the extra anchors are dropped and the remaining ones searched normally, as the issue message says.
- evidence: read
- severity: medium
- fix: packages/theme/src/engine/entries.ts, packages/theme/src/engine/ramps.ts
- size: line
- cause: anchors not sliced to steps before generate
- confidence: sure

## generateTokens throws instead of returning problems for a missing root or missing parent
- where: packages/theme/src/engine/emit/tokens.ts:25 (generateTokens)
- scenario: a definition set with zero or two themes that extend nothing (e.g. a new theme added without `extends`), or a theme extending a name not in the set: `roots.length !== 1` throws, and `mergeChain(def, lookup)` throws "which is not defined". The type and docstring promise `{ ok: false, problems }` for "every problem that stopped it", as is done for duplicate names, so a caller handling `ok: false` crashes instead of listing the problem.
- evidence: read
- severity: low
- size: function
- cause: some refusals thrown, others returned
- confidence: sure

## Files read
packages/theme/src/engine/axisIssues.ts
packages/theme/src/engine/bake.ts
packages/theme/src/engine/color/generate.ts
packages/theme/src/engine/color/hueNames.ts
packages/theme/src/engine/color/hueSearch.ts
packages/theme/src/engine/color/oklch.ts
packages/theme/src/engine/color/paletteStats.ts
packages/theme/src/engine/color/placement.ts
packages/theme/src/engine/definition.fixture.ts
packages/theme/src/engine/deps.ts
packages/theme/src/engine/derive.ts
packages/theme/src/engine/emit/css.ts
packages/theme/src/engine/emit/dtcg.ts
packages/theme/src/engine/emit/e.tokens.css
packages/theme/src/engine/emit/manifest.ts
packages/theme/src/engine/emit/themes.ts
packages/theme/src/engine/emit/tokens.ts
packages/theme/src/engine/entries.ts
packages/theme/src/engine/merge.ts
packages/theme/src/engine/pinValues.ts
packages/theme/src/engine/ramps.ts
packages/theme/src/engine/references.ts
packages/theme/src/engine/ruleShape.ts
packages/theme/src/engine/safeNames.ts
packages/theme/src/engine/scales.ts
packages/theme/src/engine/semantics.ts
packages/theme/src/engine/steps.ts
packages/theme/src/engine/tokenSink.ts
packages/theme/src/engine/types.ts

<!-- done: 2 findings, files read: 29 -->
