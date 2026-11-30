# Findings: theme.engine

## A nested axis attribute inside a non-default theme reads the default theme's values
- where: packages/theme/src/engine/emit/css.ts:253 (emitCss, default theme's `blocks` selector) and :269 (other themes' `blocks`)
- scenario: themes `e` (default) and `x`, where `x` changes a token `surface` that varies on `mode`. Markup `<div data-wzl-theme="x" data-wzl-mode="dark"><section data-wzl-mode="light">…`. The README tells consumers to switch modes this way ("Modes are selected with a data attribute, which cascades"). The `<section>` matches the default theme's unscoped `[data-wzl-mode='light'] { --wzl-surface: … }` block. `x`'s blocks are written only as `[data-wzl-theme='x'][data-wzl-mode='light']`, which needs both attributes on one element, so nothing of `x` outranks the default's block. The section shows theme `e`'s light surface inside theme `x`, when it should show `x`'s light surface (or, failing that, `x`'s own value).
- evidence: read (selector construction at css.ts:253 and :269; README.md:29-33 documents the bare attribute)
- severity: medium
- fix: packages/theme/src/engine/emit/css.ts, packages/theme/README.md
- size: design
- cause: unscoped axis selectors belong to the default theme alone
- confidence: likely

## generateTokens throws, instead of returning problems, for a missing parent or an extends cycle
- where: packages/theme/src/engine/emit/tokens.ts:30 (generateTokens, `mergeChain(def, lookup)` inside the problems pass)
- scenario: a set where theme `b` has `extends: "missing"`, or two themes extend each other. `mergeChain` throws "…which is not defined" / "extends cycle", so `generateTokens` throws out of its `flatMap`. Its contract (`GeneratedTokens`, the doc comment) is to return `{ ok: false, problems }` for a bad set. Duplicate names, derive issues and gaps are all returned as problems, but this one input error is not.
- evidence: read
- severity: low
- fix: packages/theme/src/engine/emit/tokens.ts
- size: function
- cause: chain errors not caught into problems
- confidence: sure

## A ramp entry's bad `steps` goes unreported while any other parameter fails to settle
- where: packages/theme/src/engine/derive.ts:46 (settleEntry)
- scenario: `ramps.blue = { kind: 'lightness', steps: 'abc', hue: '{seeds.nope}', lightness: [0.9, 0.2] }`. `hue` fails (an "unknown seed" issue), so `settled` is false. `steps` is not a string array, so `steps` is undefined, the guard `steps || settled` is false, and `stepsProblem` is never asked. Only the seed issue is reported. The malformed `steps` shows up only after the seed is fixed. Each problem should be reported on its own pass.
- evidence: read
- severity: low
- size: line
- cause: steps check gated on unrelated params settling
- confidence: sure

## An untyped semantic or component is reported as `untyped-pin`
- where: packages/theme/src/engine/references.ts:83 (inferTypes)
- scenario: `semantics.radius = { value: '4px' }` with no `type`. `deriveOne` gives it type `unknown` (semantics.ts `'value' in r` branch), and `inferTypes` then pushes `{ kind: 'untyped-pin', token: 'radius' }`. No pin is involved, so an editor or build message built on the kind points the author at a pin that does not exist. The same happens for a component with no `type`.
- evidence: read
- severity: low
- fix: packages/theme/src/engine/references.ts, packages/theme/src/engine/types.ts
- size: line
- cause: issue kind assumes every untyped token is a pin
- confidence: sure

## A lightness ramp's `lightness` and `curve` are never range-checked, while categorical anchors' lightness is
- where: packages/theme/src/engine/entries.ts:121 (rampColors, lightness branch)
- scenario: `ramps.gray = { kind: 'lightness', steps: [...], lightness: [0.98, 1.3] }`, or `curve: 4`. No issue is reported. `lerp` extrapolates past [0, 1] and the gamut clamp in `toHex` silently turns the upper steps into duplicate `#ffffff` (or black below 0). The categorical branch rejects an anchor lightness outside 0–1 with "expected a number from 0 to 1", so the same bound is applied on one path and dropped on the other.
- evidence: read
- severity: low
- size: line
- cause: missing bounds check on one path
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

<!-- done: 5 findings, files read: 29 -->
