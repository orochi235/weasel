## Semantic color rules and checks treat a 3-digit (`#fff`) or opaque 8-digit hex as "not a solid color"
- where: packages/theme/src/engine/semantics.ts:12 (HEX, used by `color` in deriveSemantics and `solid` in checkSemantics)
- scenario: `pins: { surface: '#fff' }` with a semantic `text: { ramp: 'gray', contrast: { min: 4.5, against: ['surface'] } }` → derive reports `invalid` "contrast needs solid colors on both sides" and produces no `text`; the same pin under a `check: { contrast: 4.5, against: ['surface'] }` reports `"surface" is not a solid color`; a ramp step pinned to `#000` makes every `darker`/`lighter` offset rule on that ramp fail with "cannot tell which end of ramp ... is darker". `#ffffff` works in all three. paint's `hexToRgbBytes`, which `contrast`/`toLch` call, accepts `#rgb`, `#rgba`, `#rrggbb` and `#rrggbbaa`, so only this regex refuses them. `#fff` is ordinary input for a pin or a `value` rule.
- evidence: read
- severity: medium
- size: line
- cause: regex narrower than the parser it guards
- confidence: sure

## `derive` at an axis value a child adds reports every inherited `by` entry missing, while the runtime reads the parent at its default there
- where: packages/theme/src/engine/merge.ts:83 (fold), packages/theme/src/engine/derive.ts:118 (derive)
- scenario: parent `p1` has axes mode {dark, light} and `semantics.gap: { by: 'mode', dark: …, light: … }`; child `c3` extends it and adds mode value `hc` (bake.test.ts's "a child that adds an axis value" case). `chainTokens.tokenAt`/`resolveTheme`/emitCss read `p1` at its default `dark` for `hc` (commit e30e47cfe7). But `derive(c3, { mode: 'hc' })` folds the chain and picks the inherited entry at `hc`, so it reports `missing-axis-value` at `semantics.gap` (and at every inherited by-mode ramp, scale, seed, semantic); `generateTokens` then refuses the whole set, though `bake` handles it by falling through. Worse, a child's own rule that measures an inherited color (a contrast rule against an inherited by-mode `surface`, an offset over an inherited by-mode ramp) fails at `hc` and its token is baked out there, so at runtime `hc` shows the parent's value instead of the child's rule. Derive should pick inherited entries at the ancestor's local choice, as `localAxisChoices` does.
- evidence: read
- severity: medium
- fix: packages/theme/src/engine/merge.ts, packages/theme/src/engine/derive.ts, packages/theme/src/chainTokens.ts
- size: design
- cause: folded chain picked at the child's selection, not the ancestor's local one
- confidence: likely

## `generateTokens` throws on a set without exactly one root, instead of returning it as a problem
- where: packages/theme/src/engine/emit/tokens.ts:25 (generateTokens)
- scenario: a `themes/` with two themes that extend nothing (or an `extends` cycle, which leaves zero roots) → `throw new Error('themes/ needs exactly one theme that extends nothing…')`, where two themes of one name, derive issues and token gaps all come back as `{ ok: false, problems }` as the return type and docstring promise ("or every problem that stopped it"). A caller that handles `ok: false` gets an uncaught throw for one of the set-level problems.
- evidence: read
- severity: low
- size: line
- cause: one set-level check throws where the others return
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
