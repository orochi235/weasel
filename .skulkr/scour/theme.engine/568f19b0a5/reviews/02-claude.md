# theme.engine findings

## A non-default theme stamped on the root element with no axis attribute shows the default theme's values for every axis-varying token it changes
- where: packages/theme/src/engine/emit/css.ts:167 (defaultsBlock), with the `:root` block at css.ts:233
- scenario: themes `base` (default) and `x`, where `x` changes `surface` and `surface` varies on `mode`. `<html data-wzl-theme="x">` with no `data-wzl-mode`, which is the case the defaults block exists for ("an element stamping the theme and no axis"). `x`'s value at its default selection is declared only in `:where([data-wzl-theme='x']) { … }`, which has specificity 0. The default theme's `:root { --wzl-surface: … }` has specificity (0,1,0), so it wins on `<html>`, and the page gets `base`'s surface. Its `color-scheme` line loses the same way. The invariant block guards against this with `:root[data-wzl-theme='x']`, as its comment explains, but the defaults block has no such guard. Expected: `x`'s default-selection values, as on any non-root element stamped this way.
- evidence: read
- severity: medium
- fix: packages/theme/src/engine/emit/css.ts
- size: line
- cause: `:where()` defaults block ties to zero specificity against `:root`
- confidence: likely

## A contrast rule on a ramp with an empty `steps` list reports `contrast-unmet` with `picked: undefined`, plus a second, misleading issue
- where: packages/theme/src/engine/semantics.ts:229 (deriveOne, contrast branch)
- scenario: `stepsProblem` accepts `steps: []`. A semantic `{ ramp: 'r', contrast: { min: 4.5, against: ['bg'] } }` on that ramp reaches the fallback: `last` is -1 and `best.index` is 0 or -1, so it pushes `contrast-unmet` with `picked: steps[best.index]`, which is undefined, and `ratio: -1`. `atStep` then also reports "no such step on ramp". Expected: a single issue saying the ramp has no steps, like the `no ramp "r"` check just above.
- evidence: read
- severity: low
- size: line
- cause: no guard for an empty step list
- confidence: likely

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
