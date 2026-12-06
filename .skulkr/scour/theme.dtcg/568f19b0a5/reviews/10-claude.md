## fromDtcg without the axes extension wipes the base theme's color-scheme for every mode
- where: packages/theme/src/fromDtcg.ts:113 (fromDtcg, modeAxis)
- scenario: a design-tool export with `modes: { dark: …, light: … }` and no `com.weasel.axes` extension, extending `weaselTheme`. `modeAxis.values` becomes `{ dark: {}, light: {} }`; `mergeAxes` (via `themeAxes`) lets the child's value entries win whole, so `{}` replaces weasel's `{ scheme: 'dark' }` / `{ scheme: 'light' }`. `axisScheme` then returns undefined and `applyTheme` writes no `color-scheme`, so native controls and scrollbars render light-scheme on a dark theme. The fix should fall back to the inherited value entry: `getOwn(ext?.axes.mode?.values, m) ?? getOwn(themeAxes(base).mode?.values, m) ?? {}`.
- evidence: read (mergeAxes in axes.ts:73, themeAxes in resolveTheme.ts:19)
- severity: medium
- fix: packages/theme/src/fromDtcg.ts
- size: line
- cause: empty value entry overrides inherited scheme
- confidence: sure

## flattenTokens silently drops top-level tokens and tokens nested more than one group deep
- where: packages/theme/src/dtcg/flatten.ts:24 (flattenTokens)
- scenario: a DTCG export (Tokens Studio, Figma variables) with `{ color: { gray: { 100: { $value, $type } } } }` or a top-level token `{ fg: { $value: '#fff', $type: 'color' } }`. The inner loop skips `gray` because it has no `$value`, and it skips the top-level token's `$value`/`$type` keys, so these tokens vanish with no error. `fromDtcg` says it is "for tokens exported by a design tool", and those tools usually nest. The code should throw on them, as it does for a missing `$type`, rather than drop them quietly.
- evidence: read
- severity: medium
- size: function
- cause: only one group level walked; non-token leaves skipped silently
- confidence: sure

## parseTokenValue on a fontFamily that holds a var() turns the reference into a quoted family name
- where: packages/theme/src/dtcg/value.ts:63 (parseTokenValue / readFontStack)
- scenario: editing `font-numeric`, whose value is `'Oswald Tabular', var(--wzl-font-ui)`. `readFontStack` returns `['Oswald Tabular', 'var(--wzl-font-ui)']` and stores it as a list. `serializeTokenValue` → `fontStack` then sees `var(--wzl-font-ui)`, which fails `BARE_FAMILY`, and writes `'Oswald Tabular', 'var(--wzl-font-ui)'`: a literal family name, so the fallback to the UI face is lost. `readFontStack` also splits at commas inside `var(--x, a, b)`. Text holding `var(` or a paren should stay text.
- evidence: read
- severity: medium
- size: function
- cause: font-stack reader ignores parens/var()
- confidence: sure

## parseTokenValue reads an empty or half-typed cubicBezier component as 0
- where: packages/theme/src/dtcg/value.ts:59 (parseTokenValue)
- scenario: someone types `0.3, 0, 0.6,` (trailing comma, mid-edit) or `cubic-bezier(0.3,,0.6,1)`. `Number('')` is 0, which is finite, so the result is `[0.3, 0, 0.6, 0]` and not the raw text. That contradicts the doc: "a half-typed value stays editable". x components outside 0–1 are accepted too, and CSS rejects them.
- evidence: read
- severity: low
- size: line
- cause: Number('') === 0
- confidence: sure

## A themed subtree inherits the page's font weight, though fonts.css re-sets its font family for the same reason
- where: packages/theme/src/fonts.css:16
- scenario: `:root` sets `font-weight: var(--wzl-font-weight-normal)`, which computes against the page's tokens. A subtree under a theme whose `font-weight-normal` differs (say 400) inherits the page's 300, because `:where([data-wzl-theme])` re-sets only `font-family`. The comment gives a rationale that applies to the weight just as much.
- evidence: read
- severity: low
- size: line
- cause: family re-set, weight not
- confidence: likely

## colorAt on a ramp list returns undefined instead of throwing when the resolved theme lacks the step
- where: packages/theme/src/colorList.ts:29 (colorAt)
- scenario: a ctx whose `resolved` lacks `--wzl-<ramp>-<step>` (a ramp the theme names without its tokens, or a `ctx.resolved` from another theme than `ctx.theme`). `colorAt` returns `undefined` typed as string, where the doc says "Throws on an item nothing answers". `colorCssAt` writes a `var()` to a property that does not exist.
- evidence: read
- severity: low
- size: line
- cause: missing answered() check on ramp path
- confidence: sure

## A by-axis `gates` on a generated color list is spread raw into the generator's constraints
- where: packages/theme/src/colorListItems.ts:52 (generatedColors)
- scenario: `GeneratedColors.gates` is typed as `CategoricalRampDef['gates']`, which is `Varying<…>`. A `{ by: 'mode', dark: {...}, light: {...} }` gates object spreads `by`/`dark`/`light` into `Constraints`, where they are ignored, so every gate is silently dropped. Per-gate by-axis values pass through unpicked as well. Either pick against a selection or narrow the type.
- evidence: read
- severity: low
- size: function
- cause: Varying gates not picked
- confidence: likely

## A tint list holding `{ ref: 'tint' }` recurses without bound
- where: packages/theme/src/colorSource.ts:63 (tintSource), packages/theme/src/colorSource.ts:94 (tintCss)
- scenario: `tints: [{ ref: 'tint', index: 1 }]`. `colorSourceLiteral({ref:'tint'})` → `tintSource` returns that same ref → `resolvePaletteColor` resolves it → `tintSource` again, until the stack overflows. `tintCss` guards `item.ref !== TINT_REF`, but its fallback `literalCss(source)` enters the same loop. The fix should return null for a tint item that names the tint list.
- evidence: read
- severity: low
- size: line
- cause: no self-reference guard
- confidence: likely

## fromDtcg does not validate the mode names it reads from the `modes` groups
- where: packages/theme/src/fromDtcg.ts:91 (fromDtcg, modeNames / tokenIn)
- scenario: axis values from the extension go through `axisValueProblem`, but mode names taken from `Object.keys(layer.modes)` do not. A mode named `by` makes `setOwn(branch, 'by', token)` overwrite the `by: 'mode'` discriminator, so the branch stops being a by-axis value and is read as a raw token. Mode values given in `ext.axes.mode` with no mode group are also dropped from the axis, so an extension default naming one throws.
- evidence: read
- severity: low
- size: line
- cause: modeNames skip axisValueProblem
- confidence: likely

## Files read
packages/theme/src/appearance.ts
packages/theme/src/applyTheme.ts
packages/theme/src/axes.ts
packages/theme/src/blendTheme.ts
packages/theme/src/boxShadow.ts
packages/theme/src/capText.module.css
packages/theme/src/chainTokens.ts
packages/theme/src/colorList.ts
packages/theme/src/colorListItems.ts
packages/theme/src/colorMode.ts
packages/theme/src/colorSource.ts
packages/theme/src/cssNumber.ts
packages/theme/src/currentColor.ts
packages/theme/src/definition.ts
packages/theme/src/dtcg/axesExtension.ts
packages/theme/src/dtcg/color.ts
packages/theme/src/dtcg/flatten.ts
packages/theme/src/dtcg/resolve.ts
packages/theme/src/dtcg/types.ts
packages/theme/src/dtcg/value.ts
packages/theme/src/engine.ts
packages/theme/src/faces.css
packages/theme/src/fonts.css
packages/theme/src/fromDtcg.ts
packages/theme/src/generated/manifest.ts
packages/theme/src/generated/themes.ts
packages/theme/src/generated/tokens.css
packages/theme/src/hooks.ts

<!-- done: 9 findings, files read: 28 -->
