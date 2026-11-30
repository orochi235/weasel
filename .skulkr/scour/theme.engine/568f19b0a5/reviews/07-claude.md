## A color scheme on two axes is never reported by `derive`, so `generateTokens` throws from `emitCss` instead of returning it as a problem
- where: packages/theme/src/engine/emit/css.ts:49 (checkSchemes)
- scenario: a definition whose `mode` axis values carry `scheme` and whose second axis (say `contrast: { values: { high: { scheme: 'dark' }, ... } }`) also carries one. `axisIssues` checks only the axis name, the values one at a time (`axisValueProblem`) and the default, so `derive` reports no issue at any selection. The editor shows the definition as clean. `generateTokens` gets past its derive-issue gate, calls `emitCss`, and `checkSchemes` throws `only one axis may carry a color scheme`. `build-tokens.ts` handles only `result.ok === false`, so it dies on an uncaught exception instead of printing the problem list. Expected: `axisIssues` (and so `derive`) reports an `invalid` issue at `axes`, and `generateTokens` returns `{ ok: false, problems }`, as it does for every other axis problem (no values, bad default).
- evidence: read (grep: the rule exists only in css.ts:49)
- severity: low
- fix: packages/theme/src/engine/axisIssues.ts, packages/theme/src/engine/emit/css.ts
- size: function
- cause: the check is made at one emitter, not where axis problems are reported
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

<!-- done: 1 findings, files read: 29 -->
