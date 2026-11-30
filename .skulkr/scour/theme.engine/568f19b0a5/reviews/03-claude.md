## An element stamping one axis resets tokens that also vary on another axis to that axis's default, ignoring an outer element's value
- where: packages/theme/src/engine/emit/css.ts:203 (blocks)
- scenario: raw `tokens.css` with `<html data-wzl-mode="light">` and a panel `<div data-wzl-density="compact">`. A token depending on both axes (`pad-edge` in `e.tokens.css`) joins the density-only block at mode's *default*: `[data-wzl-density='compact'] { --wzl-pad-edge: var(--wzl-pad); }`. The panel declares that value itself, so it shows the dark-mode `var(--wzl-pad)` instead of light's `0px`. Meanwhile `--wzl-surface`, which varies on mode only, still inherits light. One subtree ends up half light and half dark. The README shows the outer `data-wzl-mode` pattern. Expected: the value at the outer mode, or at least one consistent choice for every mode-dependent token.
- evidence: read (`blocks` membership `set.every(a => plan.all(n).includes(a))` with `plan.value(name, combo)` filling missing axes from defaults; the shipped fixture `e.tokens.css` lines 44–54)
- severity: medium
- fix: packages/theme/src/engine/emit/css.ts
- size: design
- cause: partial-axis blocks bake other axes at their defaults
- confidence: sure

## The `var()` expansion that decides which tokens a theme redeclares ignores `var()` with a fallback or inner whitespace
- where: packages/theme/src/engine/emit/css.ts:84 (Resolved.expanded)
- scenario: a pin `--wzl-pad: var(--wzl-gap, 4px)` (or `var( --wzl-gap)`) in the default theme, plus a theme `x` that changes `gap`. The regex `/var\(--wzl-([^)]+)\)/` captures `gap, 4px`, and `this.token` finds no token by that name. Both themes then expand to the same `<unset gap, 4px>`, so `pad` is not counted in `differs` and is never redeclared under `[data-wzl-theme='x']`. Inside `x` the element inherits `pad` as it was computed at `:root`, with the default theme's `gap`. `deps.ts`'s `VAR_REF` does accept both forms (`var\(\s*--wzl-([\w-]+)`), so the two places answer differently.
- evidence: read
- severity: low
- fix: packages/theme/src/engine/emit/css.ts
- size: line
- cause: regex disagrees with deps' VAR_REF
- confidence: likely

## generateTokens throws rather than returning problems for a missing root or a theme extending an unknown theme
- where: packages/theme/src/engine/emit/tokens.ts:27 (generateTokens)
- scenario: a `themes/` set with zero or two roots throws `themes/ needs exactly one theme…`. A theme whose `extends` names no definition throws from `mergeChain`/`foldChain` inside the problems loop. Both escape the `{ ok: false, problems }` channel, which the doc says carries "every problem that stopped it". `build-tokens.ts` handles only `!result.ok`, so the user gets a stack trace instead of the problem list. The other definition-set errors (duplicate names, derive issues, missing tokens) are returned.
- evidence: read
- severity: low
- size: function
- cause: two error channels for set-level problems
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

<!-- done: 3 findings, files read: 29 -->
