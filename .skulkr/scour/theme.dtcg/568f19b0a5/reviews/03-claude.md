# Findings: theme.part1

## parseTokenValue quotes a `var()` in a font stack, which breaks the built-in `font-numeric` when it is edited
- where: packages/theme/src/dtcg/value.ts:20 (readFontStack) and :9 (fontStack)
- scenario: an editor shows `--wzl-font-numeric` as `'Oswald Tabular', var(--wzl-font-ui)` and parses the text back with `parseTokenValue('fontFamily', text)`. That gives `['Oswald Tabular', 'var(--wzl-font-ui)']`, and `serializeTokenValue` then writes `'Oswald Tabular', 'var(--wzl-font-ui)'`, because `var(...)` is not a bare identifier. The browser now looks for a family literally named "var(--wzl-font-ui)", and every non-digit glyph falls to the default face instead of the UI face. readFontStack also splits at a comma inside `var(--x, a, b)`. The fix: keep a piece that is a function (`var(`, `env(`) bare and unsplit, both when reading and when writing.
- evidence: read
- severity: medium
- fix: packages/theme/src/dtcg/value.ts
- size: function
- cause: font-stack reader/writer ignore CSS functions
- confidence: sure

## parseTokenValue reads a half-typed cubic-bezier with an empty slot as 0
- where: packages/theme/src/dtcg/value.ts:63 (parseTokenValue)
- scenario: someone types `0.32, 0, 0.67,` (or `cubic-bezier(0.3,,0.5,1)`). `Number('')` is 0 and finite, so this comes back as `[0.32, 0, 0.67, 0]` and the curve changes silently. The doc says text that does not parse stays text, so a half-typed value stays editable; here an empty part should keep the raw text.
- evidence: read
- severity: low
- size: line
- cause: Number('') === 0 accepted as a component
- confidence: sure

## flattenTokens silently drops every token under a nested group
- where: packages/theme/src/dtcg/flatten.ts:33 (flattenTokens)
- scenario: design tools export nested groups, for example `{ color: { gray: { "100": { $value: "#eee" } } } }`, and fromDtcg's doc names this path "for tokens exported by a design tool". At the second level `gray` is not a token, so `continue` skips it. The whole subtree vanishes with no error, and the theme loads with the base theme's values in its place. It should either recurse (leaf names stay flat, `$type` inherited down the chain) or throw, naming the group.
- evidence: read
- severity: medium
- size: function
- cause: only one group level walked; non-token children ignored silently
- confidence: sure

## fromDtcg accepts a mode named `by` (and other values the ruling refuses) when it comes from `modes` keys
- where: packages/theme/src/fromDtcg.ts:94 (fromDtcg, modeNames / tokenIn)
- scenario: docs/unruled.md (2026-11-22) rules that fromDtcg throws on an axis value named `by`. That check (`axisValueProblem`) runs only on `$extensions["com.weasel.axes"]`. Mode names taken from `doc.modes` keys are never checked. Take a document with `modes: { by: {...}, dark: {...} }` and no extension: tokenIn builds `{ by: 'mode', ... }`, then `setOwn(branch, 'by', token)` overwrites the `by` key. isByAxis then reads the branch as a plain RawToken object, which has no `type`/`value`, so resolution breaks later, far from the cause. Validate `modeNames` with axisValueProblem as well.
- evidence: read
- severity: low
- size: line
- cause: mode names bypass axis-value validation
- confidence: sure

## colorSourceCss hangs on a negative or fractional index into an endless palette sequence
- where: packages/theme/src/colorSource.ts:107 (nth), used by namedThemeRef at :143
- scenario: the palette has `{ name: 'seq', colors: function* () { for (;;) yield ... } }` (paint supports endless sequences), and someone calls `colorSourceCss({ ref: 'seq', index: -1 }, ctx)` or uses `index: 1.5`. The local `nth` never matches and iterates forever. Paint's own `nth` (paint/src/palette.ts:62) returns undefined for a non-integer or negative index; this copy lacks that guard. This is also a second answer to one question: reuse paint's guard.
- evidence: read
- severity: medium
- size: line
- cause: duplicated nth without integer/negative guard
- confidence: sure

## A generated-colors list with by-axis `gates` spreads the branch keys into the generator's constraints
- where: packages/theme/src/colorListItems.ts:52 (generatedColors)
- scenario: `GeneratedColors.generate.gates` is typed as `CategoricalRampDef['gates']`, which is `Varying<...>` (each gate, or the whole record, can be `{ by: 'mode', dark: ..., light: ... }`). generatedColors spreads `g.gates` straight into `Constraints`. For a by-axis record, the generator receives keys `by`, `dark`, `light` and none of the intended gates; for a by-axis gate value, it receives an object where it expects a number. There is no selection here to pick with, so the type should either drop `Varying` or the function should pick against a selection.
- evidence: read
- severity: low
- size: function
- cause: Varying type accepted, never picked
- confidence: likely

## fonts.css resets a themed subtree's face but not its weight
- where: packages/theme/src/fonts.css:16
- scenario: `:root` sets `font-family` and `font-weight` from the page's tokens. `:where([data-wzl-theme])` re-declares only `font-family`, so a subtree themed apart inherits the page's computed weight (weasel's `--wzl-font-weight-normal`, 300) instead of its own theme's. If the subtree's theme pairs `font-ui` with a face whose normal weight differs, for example Inter (faces.css declares only weight 400), its text renders at 300 (synthesized or fallback) rather than at its theme's normal weight. It should also set `font-weight: var(--wzl-font-weight-normal)` there.
- evidence: read
- severity: low
- size: line
- cause: subtree rule restates family only
- confidence: likely

## The same kind of value has two different token types: percentage mixes are typed `number` in one place and `dimension` in another
- where: packages/theme/src/generated/manifest.ts:72 (`--wzl-panel-tint-mix`, and `stance-clarify-tint-mix` at :88, both `number` with "14%"/"22%") vs :128 (`--wzl-slider-track-mix`, `slider-thumb-mix`, both `dimension` with "40%"/"100%")
- scenario: the manifest says it is meant for tooling that presents tokens (forge's CSS-vars panel, token browsers). A browser that picks an editor by type offers a number editor for "14%" and a length editor for "40%", although both are color-mix percentages. The source JSON (packages/theme/themes/weasel.json) should give them one type.
- evidence: read
- severity: low
- fix: packages/theme/themes/weasel.json (then regenerate)
- size: line
- cause: inconsistent authored $type
- confidence: sure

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

<!-- done: 8 findings, files read: 28 -->
