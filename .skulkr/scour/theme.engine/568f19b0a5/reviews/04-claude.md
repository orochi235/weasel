# Findings: theme.engine

## A non-default theme's axis-varying tokens lose to the default theme's `:root` block on the root element
- where: packages/theme/src/engine/emit/css.ts:150 (defaultsBlock)
- scenario: two themes, default `d` and `x extends d`, where `x` changes a token that varies by mode (say `surface` at mode=dark). Stamp `<html data-wzl-theme='x'>` with no axis attribute (static markup, SSR before `applyTheme` runs). The block meant for exactly this case, `:where([data-wzl-theme='x']) { --wzl-surface: … }`, has zero specificity, while the default's `:root { --wzl-surface: … }` has (0,1,0), so the root element shows `d`'s surface (and `d`'s `color-scheme`) instead of `x`'s defaults. Only `x`'s axis-invariant tokens get through, because that block alone is written `:root[data-wzl-theme='x'], [data-wzl-theme='x']`, a guard the comment beside it explains. On any element other than the root the `:where()` block works, since nothing else matches it.
- evidence: read (traced selector specificity against the emitted `:root` block; not run)
- severity: medium
- fix: packages/theme/src/engine/emit/css.ts
- size: function
- cause: `:where()` defaults block outranked by `:root`
- confidence: likely

## `generateTokens` throws on some bad theme sets and returns `ok: false` problems on others
- where: packages/theme/src/engine/emit/tokens.ts:27 (generateTokens)
- scenario: a set with two themes named alike returns `{ ok: false, problems }`, as its type promises ("or every problem that stopped it"). But a set with no root theme, or two roots (someone adds a second theme that forgets `extends`), throws `themes/ needs exactly one theme that extends nothing`. So does a theme whose `extends` names a theme missing from the set, or an `extends` cycle (thrown by `mergeChain` → `fold` inside the problems loop). A caller that handles `ok: false` crashes on these, which are just as ordinary authoring mistakes as a repeated name.
- evidence: read
- severity: low
- fix: packages/theme/src/engine/emit/tokens.ts
- size: function
- cause: two failure channels for one decision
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
