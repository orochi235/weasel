# Findings: theme.engine

## A non-default theme stamped on the root element without some axis attribute reads the default theme's values for tokens on that axis
- where: packages/theme/src/engine/emit/css.ts:135 (defaultsBlock)
- scenario: themes `a` (default) and `b`, where `b` changes a token that varies on `density` (say `--wzl-gap`). The page writes `<html data-wzl-theme="b" data-wzl-mode="dark">`, stamping no density (the site's color mode stamps only `data-wzl-mode`, the case unruled.md 2026-11-21 names). The root element matches `:root { --wzl-gap: <a's value> }`, which is specificity (0,1,0), and `:where([data-wzl-theme='b']) { --wzl-gap: <b's value> }`, which is (0,0,0). No `[data-wzl-theme='b'][data-wzl-density=…]` block matches. So `:root` wins and the page shows theme `a`'s gap under theme `b`. With no axis stamped at all, every axis-varying token `b` changes shows `a`'s value. The invariant block right below guards against exactly this with `:root[data-wzl-theme='b'], [data-wzl-theme='b']`. The defaults block lacks that guard, so it only works on elements below the root. `applyTheme` always stamps every axis, so only hand-written attributes reach this.
- evidence: read
- severity: medium
- fix: packages/theme/src/engine/emit/css.ts
- size: line
- cause: `:where()` scoping outranked by `:root`
- confidence: sure

## The hue-gap gate measures a neutral anchor at a meaningless hue
- where: packages/theme/src/engine/color/hueSearch.ts:228 (searchHues), packages/theme/src/engine/color/hueSearch.ts:45 (measure)
- scenario: a categorical ramp with a gray "other" anchor (`{ name: 'other', hue: 200, lightness: 0.6, chroma: 0 }`), which is common in chart palettes. `measure` takes the anchor's hue from `toLch` of a gray hex, where OKLCH hue is undefined (atan2 of rounding noise). `penalty` and `penaltyAt` then hold every free hue at least `floorDegrees` (32.4° at the defaults' count 10, hueFloor 0.9) away from that phantom hue. Meanwhile `seedRings` seeds around the authored `a.hue` (200). The result excludes a band of real hues for no reason, and the palette can come back infeasible when the free hues alone would fit. `summarize`'s `minHueGap` and `hueFloorShare` count the gray too, so they report a crowding that isn't there.
- evidence: read
- severity: medium
- fix: packages/theme/src/engine/color/hueSearch.ts, packages/theme/src/engine/color/paletteStats.ts
- size: function
- cause: hue gate applied to achromatic colors
- confidence: likely

## `generateTokens` throws on some bad theme sets and returns problems on others
- where: packages/theme/src/engine/emit/tokens.ts:25 (generateTokens)
- scenario: a `themes/` set with no theme that extends nothing (`a extends b`, `b extends a`), or with two roots, throws `themes/ needs exactly one theme that extends nothing`. A set with a repeated name returns `{ ok: false, problems }`. A theme extending a name not in the set throws from `mergeChain` (`which is not defined`), and so does an extends cycle among non-root themes. The result type and the doc comment ("or every problem that stopped it") say the refusal comes back as problems, so a caller handling `ok: false` crashes on the root-count case instead.
- evidence: read
- severity: low
- fix: packages/theme/src/engine/emit/tokens.ts
- size: function
- cause: same refusal answered two ways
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
