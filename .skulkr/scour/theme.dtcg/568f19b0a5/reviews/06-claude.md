# Findings: theme.part1

## A theme subtree re-sets its font family from its own tokens but keeps the page's font weight
- where: packages/theme/src/fonts.css:15 (`:where([data-wzl-theme])` rule)
- scenario: `:root` sets `font-family: var(--wzl-font-ui)` and `font-weight: var(--wzl-font-weight-normal)`. Both are computed at `:root` from the page's tokens and then inherited. The `[data-wzl-theme]` rule restates only `font-family`, so a subtree applied with a theme whose `font-weight-normal` differs (say 400 for a face whose 300 is too thin) still renders at the page's 300. It should restate `font-weight: var(--wzl-font-weight-normal)` too, for the same reason the comment gives for the family.
- evidence: read
- severity: medium
- size: line
- cause: only one of the two root declarations is restated per theme root
- confidence: sure

## parseTokenValue accepts a half-typed cubic-bezier with empty parts as a finished curve
- where: packages/theme/src/dtcg/value.ts:67 (parseTokenValue)
- scenario: the user types `cubic-bezier(0.3, 0, 0.6,` (or `0.3,,0.6,1`). Each empty piece goes through `Number('')`, which gives 0 and is finite, so the result is `[0.3, 0, 0.6, 0]`. The doc promises that text which does not parse is kept as text so a half-typed value stays editable; instead the text is replaced by a curve the user never wrote. x1 and x2 outside [0, 1], which CSS rejects, are also accepted.
- evidence: read
- severity: medium
- size: line
- cause: `Number('')` is 0; empty pieces aren't rejected
- confidence: sure

## readFontStack throws on a hex escape past U+10FFFF and turns `\0` into NUL
- where: packages/theme/src/dtcg/value.ts:39 (readFontStack)
- scenario: `parseTokenValue('fontFamily', "'\\110000'")` (or any `\FFFFFF` typed while editing) reaches `String.fromCodePoint(0x110000)`, which throws a RangeError, so an editor's parse of half-typed text crashes instead of keeping the text. CSS reads such an escape, and `\0`, as U+FFFD; here `\0` becomes U+0000.
- evidence: read
- severity: low
- size: line
- cause: decoded code point is not clamped to the valid range
- confidence: sure

## The static weasel root block leaves out the invariant tokens, so a weasel subtree inside another theme inherits that theme's values
- where: packages/theme/src/generated/tokens.css:262 (`:where([data-wzl-theme='weasel'])`)
- scenario: an element tagged `data-wzl-theme="weasel"` (static CSS, no applyTheme) sits inside a root that applyTheme gave theme `x`. The block re-declares only the axis-varying tokens and the references. `--wzl-gray-*`, `--wzl-radius-*`, `--wzl-swatch-*`, `--wzl-space-*`, the font stacks, `--wzl-danger-base` and the like still inherit from `x`, and `var(--wzl-gray-800)` inside the block then resolves to x's gray. The subtree looks partly like `x`. applyTheme's own rule declares every token, so the two paths answer "what does a weasel root declare" differently.
- evidence: read
- severity: low
- fix: packages/theme/src/engine/emit/css.ts
- size: function
- cause: the theme block is emitted as varying-only, the same as the mode and density blocks
- confidence: likely

## colorAt on a ramp list returns undefined rather than throwing when the theme has no token for the step
- where: packages/theme/src/colorList.ts:31 (colorAt)
- scenario: a theme from `fromDtcg` declares a ramp through `com.weasel.ramps`, but its tokens don't carry matching `<ramp>-<step>` names, or `ctx.resolved` belongs to a different theme than `ctx.theme`. `ctx.resolved[...]` is then undefined and is returned typed as `string`, so a canvas paints with undefined. The non-ramp path throws "nothing answers item i", as the doc promises; the ramp path skips that check.
- evidence: read
- severity: low
- size: line
- cause: the ramp branch bypasses `answered()`
- confidence: sure

## A ramp with no steps yields the property `--wzl-<ramp>-undefined`
- where: packages/theme/src/colorListItems.ts:94 (pickStep)
- scenario: a DTCG document with `com.weasel.ramps: { swatch: [] }` and tints `{ ramp: 'swatch' }`. `wrap(i, 0)` is NaN, so `steps[NaN]` is undefined, and colorCssAt writes `var(--wzl-swatch-undefined)`. colorItemAt throws "empty color list" in the same case.
- evidence: read
- severity: low
- fix: packages/theme/src/fromDtcg.ts
- size: line
- cause: no empty-steps check on the ramp path
- confidence: sure

## fromDtcg accepts any object as a tint list, so colorAt later answers undefined
- where: packages/theme/src/fromDtcg.ts:77 (readTints)
- scenario: `$extensions["com.weasel.tints"]: {}` or `{ "foo": 1 }` passes the `isRecord` check. colorItemAt then reads `colors.length`, which is undefined, so `undefined === 0` is false and `colors[NaN]` returns undefined. A `{ref:'tint'}` resolves to nothing, and colorCount reports undefined as if the list were a function. A record that is neither `{ramp}` nor `{generate}`, or an array holding non-colors, should be rejected at load, as `readRamps` does for ramps.
- evidence: read
- severity: low
- size: function
- cause: tint list shape not validated
- confidence: sure

## flattenTokens silently drops tokens nested more than one group deep
- where: packages/theme/src/dtcg/flatten.ts:37 (flattenTokens)
- scenario: a design-tool export in standard DTCG nesting, such as `{ color: { gray: { "100": { $value: "#eee" } } } }`. `gray` isn't a token, so `continue` skips it, and every token under it disappears without an error. `fromDtcg`, documented as the path for tokens exported by a design tool, then loads a theme that quietly falls back to the base theme's values. Throwing on a nested group would make the one-level rule visible.
- evidence: read
- severity: low
- size: line
- cause: a non-token child of a group is skipped instead of rejected
- confidence: sure

## Blending integer-only tokens produces fractions CSS rejects
- where: packages/theme/src/blendTheme.ts:32 (blendNumbers)
- scenario: applyTheme with `weights` across two selections whose `--wzl-z-modal` differs (1000 and 1100) writes `1050`, which is fine, but at uneven weights it writes `1033.3333`. `z-index: var(--wzl-z-modal)` then becomes invalid at computed-value time and falls back to `auto` partway through the transition. Tokens typed `number` that CSS reads as `<integer>` need rounding, or should take the heaviest value.
- evidence: read
- severity: low
- size: function
- cause: blend ignores the token's type
- confidence: likely

## The manifest groups info apart from the other status colors
- where: packages/theme/src/generated/manifest.ts:105 (`--wzl-info-base`, `--wzl-info`)
- scenario: `danger-base`, `warning-base`, `success-base`, `danger`, `warning` and `success` are grouped `status`, but `info-base` and `info` are grouped `info`. `GRADE_TOKENS` (appearance.ts) treats info as one of the four grades. A token browser grouping by `group` splits the status set.
- evidence: read
- severity: low
- fix: packages/theme/scripts/build-tokens.ts
- size: line
- cause: the prefix-to-group mapping lacks `info`
- confidence: likely

## The font-numeric description says Oswald Tabular carries only digits and the figure space; its face also claims + and −
- where: packages/theme/src/generated/manifest.ts:173 (`--wzl-font-numeric` description); packages/theme/src/faces.css:20
- scenario: faces.css gives the face `unicode-range: U+002B, U+0030-0039, U+2007, U+2212`. The token description, which is published in the manifest, tokens.css and THEME_SOURCES, says "Oswald Tabular carries only 0-9 and the figure space (U+2007); every other character falls through". A reader sizing a column of signed figures goes by the description and gets it wrong.
- evidence: read
- severity: low
- fix: packages/theme/themes/weasel.json
- size: line
- cause: description not updated when + and − joined the subset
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

<!-- done: 11 findings, files read: 28 -->
