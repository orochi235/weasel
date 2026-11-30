## A non-default theme stamped on `<html>` without axis attributes shows the default theme's values for every axis-varying token
- where: packages/theme/src/engine/emit/css.ts:139 (defaultsBlock), with the `:root` block at css.ts:217
- scenario: themes `e` (default) and `x`, where token `surface` varies by `mode` in `x` and differs from `e`. A page using the static `tokens.css` sets `<html data-wzl-theme="x">` and no `data-wzl-mode`. `x`'s default-selection values are declared only in `:where([data-wzl-theme='x'])` (specificity 0,0,0), while the default theme's `:root { --wzl-surface: … }` (0,1,0) matches the same element and wins, so `html` computes `e`'s `surface`. The invariant block guards exactly this case with `:root[data-wzl-theme='x']` (css.ts:252 comment), but the axis-varying tokens get no such guard. On any non-root element the `:where` block is the only rule matching, so the bug shows only on the root, which is the most common place to stamp a page theme.
- evidence: read (CSS specificity of the emitted selectors; `applyTheme` inlines its own rule with every axis stamped, so it avoids this, but the static stylesheet path does not)
- severity: medium
- size: line
- cause: `:where()` block loses to the default's `:root` on the root element
- confidence: sure

## `generateTokens` throws for some refusals and returns `ok: false` for others
- where: packages/theme/src/engine/emit/tokens.ts:25 (generateTokens)
- scenario: two themes with one name → `{ ok: false, problems }`; zero or two root themes → `throw new Error(...)`; a theme whose `extends` names a theme not in the set → `mergeChain` at tokens.ts:29 throws `Theme "x" extends "y", which is not defined` rather than being a listed problem. A caller written against the documented result type ("or every problem that stopped it") gets an exception for the set-level mistakes most likely to happen when adding a theme file. The same question (is this set of definitions emittable) is answered two ways.
- evidence: read
- severity: low
- size: function
- cause: root-count and extends-resolution checks throw instead of joining `problems`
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
