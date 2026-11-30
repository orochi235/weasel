## parseTokenValue turns a fontFamily stack holding var() into a quoted family name
- where: packages/theme/src/dtcg/value.ts:18 (readFontStack) / :65 (parseTokenValue)
- scenario: the built-in `font-numeric` token is the string `'Oswald Tabular', var(--wzl-font-ui)`. The theme editor (apps/theme-editor/src/theme/model.ts:119, PinRepair.tsx:23) re-parses edited text with `parseTokenValue('fontFamily', …)`, which returns `['Oswald Tabular', 'var(--wzl-font-ui)']`. `serializeTokenValue` then quotes the second entry because it is not a bare identifier, so the CSS becomes `'Oswald Tabular', 'var(--wzl-font-ui)'`: a family literally named "var(--wzl-font-ui)". The fallback to the UI face is gone. `var(--a, Arial, serif)` also gets split at the commas inside the parentheses. A stack containing var() (or any function) should stay text, or it should split only at top-level commas and leave function pieces bare.
- evidence: read
- severity: medium
- fix: packages/theme/src/dtcg/value.ts
- size: function
- cause: font-stack split/quote ignores parentheses and functions
- confidence: sure

## parseTokenValue accepts a half-typed cubic-bezier, treating empty parts as 0
- where: packages/theme/src/dtcg/value.ts:68 (parseTokenValue)
- scenario: the user types `0.32, 0, 0.67,` (or `cubic-bezier(0.32,,0.67,1)`). Split gives four parts, `Number('')` is 0, and every part is finite, so the editor commits `[0.32, 0, 0.67, 0]`, a different curve. The doc says text that does not parse "is kept as text … so a half-typed value stays editable". An empty part should fail the parse.
- evidence: read
- severity: low
- size: line
- cause: Number('') === 0
- confidence: sure

## fonts.css re-sets only font-family on a themed subtree; font-weight keeps the page theme's value
- where: packages/theme/src/fonts.css:16
- scenario: `:root` sets `font-weight: var(--wzl-font-weight-normal)`, so the weight is computed against the page's tokens and inherited as a number. A subtree whose theme (applyTheme) declares a different `--wzl-font-weight-normal` still renders at the page's weight. The comment's own reason ("the one inherited from `:root` resolved the page's tokens") applies just as much to font-weight, and the `:where([data-wzl-theme])` rule should set it too.
- evidence: read
- severity: low
- size: line
- cause: only one of the two :root typography declarations repeated
- confidence: likely

## font-numeric's description says Oswald Tabular carries only digits and U+2007, but faces.css also maps + and −
- where: packages/theme/src/generated/manifest.ts (--wzl-font-numeric) / packages/theme/src/faces.css:20
- scenario: `unicode-range: U+002B, U+0030-0039, U+2007, U+2212` also sends `+` and `−` to the tabular face. The token description in the manifest, tokens.css and themes.ts says "carries only 0-9 and the figure space (U+2007); every other character falls through to the UI face", which is wrong about the signs. Fix the source theme JSON and regenerate.
- evidence: read
- severity: low
- fix: packages/theme/themes/weasel.json (source of the description), regenerated outputs
- size: line
- cause: description not updated when the range grew
- confidence: sure

## The static weasel theme block leaves out invariant tokens, so a nested weasel subtree inherits the outer theme's ramps
- where: packages/theme/src/generated/tokens.css:250 (`:where([data-wzl-theme='weasel'])`)
- scenario: the weasel theme block declares only the tokens that vary by axis. Its aliases (`--wzl-surface: var(--wzl-gray-800)`, `--wzl-code-keyword: var(--wzl-swatch-violet)`, `--wzl-panel-radius`…) resolve against whatever invariant tokens (gray ramp, swatches, radii, fonts, `--wzl-danger-base`) the element inherits. Put a `data-wzl-theme='weasel'` subtree inside another theme's subtree, where that theme redefines those tokens and the weasel rule comes from this static sheet rather than applyTheme, and weasel's surface, code colors and so on take the outer theme's values. Under applyTheme the full resolved set is written, so the two paths disagree.
- evidence: read
- severity: low
- fix: packages/theme/src/engine/emit/css.ts
- size: function
- cause: theme-root block emits only axis-varying tokens
- confidence: likely

## colorAt on a ramp list returns undefined instead of throwing when the resolved theme lacks the step's token
- where: packages/theme/src/colorList.ts:31 (colorAt)
- scenario: a ramp declared in `ramps` whose step token is missing from `ctx.resolved` (a DTCG import with `com.weasel.ramps` naming steps that no token defines, or a ctx whose `resolved` came from another theme). `ctx.resolved[...]` is undefined, and colorAt returns it typed as a string, despite the doc's "Throws on an item nothing answers". Both other paths go through `answered`. The ramp path should too.
- evidence: read
- severity: low
- size: line
- cause: ramp branch bypasses `answered`
- confidence: sure

## applyTheme with weights stamps color-scheme from the unblended selection
- where: packages/theme/src/applyTheme.ts:107 (applyTheme)
- scenario: when a transition runs mode dark→light with `weights: { mode: { dark: 0.1, light: 0.9 } }` and `selection` still `{ mode: 'dark' }`, the tokens are 90% light but `color-scheme: dark` stays until the selection changes. Native controls and scrollbars keep the dark scheme throughout. The scheme should follow the heaviest-weighted value, as other non-blendable values do in blendTheme.
- evidence: read
- severity: low
- size: function
- cause: scheme read from `sel` rather than the weighted selections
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

<!-- done: 7 findings, files read: 28 -->
