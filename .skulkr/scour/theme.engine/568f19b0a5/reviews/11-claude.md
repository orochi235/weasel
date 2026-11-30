## Semantic contrast rules and checks reject short and 8-digit hex colors as "not solid", though the kit's hex reader accepts them
- where: packages/theme/src/engine/semantics.ts:12 (HEX, used by `color` in deriveSemantics and `solid` in checkSemantics)
- scenario: pin `surface: '#fff'` (or a component/value `'#FFF'`, `'#ffffffff'`) and a semantic `{ ramp: 'gray', contrast: { min: 4.5, against: ['surface'] } }` → `env.color('{surface}')` returns undefined because `/^#[0-9a-f]{6}$/i` fails, so derive reports `invalid: contrast needs solid colors on both sides` and the build refuses the theme; a `check` against it reports `"surface" is not a solid color`. paint's `parseHexBytes` (packages/paint/src/hex.ts:1), which `toLch`/`contrast` call, reads `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, so the color is measurable. The same narrower regex gates ramp `anchor` values and the categorical `surface` gate in entries.ts:9.
- evidence: read
- severity: medium
- fix: packages/theme/src/engine/semantics.ts, packages/theme/src/engine/entries.ts
- size: function
- cause: second hex grammar beside paint's one reader
- confidence: likely

## `Resolved.expanded` misses `var()` references with a fallback or inner whitespace, so a token that changes with them is not redeclared for a non-default theme
- where: packages/theme/src/engine/emit/css.ts:85 (Resolved.expanded)
- scenario: default theme pins `ring: 'var(--wzl-accent, #888)'` (or `'var( --wzl-accent)'`); theme `y` changes `accent`. The regex `/var\(--wzl-([^)]+)\)/` captures `accent, #888` (or does not match at all), so both themes expand `ring` to the same `<unset accent, #888>`/unexpanded text and `ring` is left out of `differs`. `--wzl-ring` is then declared only on `:root`, where the browser substitutes the default `accent`; an element with `data-wzl-theme='y'` inherits that computed value and shows the default theme's accent in `ring`. deps.ts's `VAR_REF` (`/var\(\s*--wzl-([\w-]+)/g`) reads both forms, so dependencies and the diff answer the same question two ways.
- evidence: read
- severity: medium
- fix: packages/theme/src/engine/emit/css.ts
- size: line
- cause: var() pattern narrower than deps' VAR_REF
- confidence: likely

## `generateTokens` throws on a reference cycle, a dangling reference or a missing parent instead of returning them as problems
- where: packages/theme/src/engine/emit/tokens.ts:33 (generateTokens)
- scenario: a theme with a semantic cycle, a `{name}` that is not defined, or `extends: 'gone'` → `mergeChain`/`derive` throw out of `generateTokens`, so a caller relying on `{ ok: false, problems }` (as its doc promises for "every problem that stopped it") gets an exception, and the other themes' issues are never reported. The root-count check at line 25 throws the same way.
- evidence: read
- severity: low
- size: function
- cause: derive's documented throws not caught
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
