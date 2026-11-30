# Findings: theme.engine

## generateTokens throws instead of returning `{ ok: false, problems }` for several authoring errors its contract says it reports
- where: packages/theme/src/engine/emit/tokens.ts:25 (generateTokens)
- scenario: a set of definitions with zero or two roots (`themes/` with two themes lacking `extends`), a theme extending a name not in the set, an `extends` cycle among non-root themes, or a token reference cycle / dangling reference. `roots.length !== 1` throws explicitly at line 25; the others throw out of `mergeChain`/`derive` (fold's "not defined" / "extends cycle", checkReferences' "Reference cycle"/"which is not defined", semantics' "Semantic cycle"). The return type and doc ("the files … or every problem that stopped it"; "two definitions of one name … refuses the whole set") promise a `problems` list, and duplicate names are already returned that way. A caller that branches on `ok` (the build script, an editor preview) gets an uncaught exception for the commonest authoring mistakes instead of a problem list, and a set holding several such errors reports only the first.
- evidence: read
- severity: low
- fix: packages/theme/src/engine/emit/tokens.ts
- size: function
- cause: throws not folded into problems
- confidence: sure

## A non-default theme's defaults block loses to `:root` on the root element, which then shows the default theme's values
- where: packages/theme/src/engine/emit/css.ts:146 (defaultsBlock)
- scenario: `<html data-wzl-theme="x">` with no axis attributes (static markup, SSR, or a page that sets only the theme). The axis-varying tokens of x at x's default selection are declared only in `:where([data-wzl-theme='x'])`, which has specificity 0. The default theme's `:root { … }` has specificity (0,1,0) and matches the same element, so it wins, and html shows the default theme's values for every token x varies on an axis. Only invariant tokens are protected, by the `:root[data-wzl-theme='x']` block. The comment there shows `:root` was weighed for invariants but not for the defaults block. Expected: x's default-selection values. `applyTheme` stamps every axis, so only hand-stamped roots hit this.
- evidence: read
- severity: low
- fix: packages/theme/src/engine/emit/css.ts
- size: line
- cause: zero-specificity selector vs `:root`
- confidence: likely

## An element stamping only an axis inside a non-default theme's subtree gets the default theme's values for that axis
- where: packages/theme/src/engine/emit/css.ts:247 (emitCss, default theme `blocks` selector)
- scenario: `<div data-wzl-theme="x" data-wzl-mode="dark"><div data-wzl-mode="light">…</div></div>`. The inner element matches the default theme's unscoped `[data-wzl-mode='light']` block and no block of x, because every x block requires `[data-wzl-theme='x']` on the same element. Every token the default varies on mode is therefore declared there with the default theme's light value, overriding the x values the subtree inherited. The `redeclared` / reset machinery covers a nested theme attribute, not a bare axis attribute. Expected: x's light values, or at least x's inherited values. `applyTheme` always stamps the theme too, so only hand-written axis attributes reach this.
- evidence: read
- severity: low
- fix: packages/theme/src/engine/emit/css.ts
- size: design
- cause: unscoped axis selectors carry default-theme values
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

<!-- done: 3 findings, files read: 29 -->
