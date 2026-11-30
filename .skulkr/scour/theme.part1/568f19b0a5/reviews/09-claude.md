# Findings: theme.part1

## parseTokenValue quotes a `var()` in a font stack, and breaks the built-in `font-numeric` token on edit
- where: packages/theme/src/dtcg/value.ts:21 (readFontStack), :9 (fontStack)
- scenario: the built-in `font-numeric` token is the fontFamily string `'Oswald Tabular', var(--wzl-font-ui)`. Editing it in the theme editor (apps/theme-editor `model.ts:119` and `PinRepair.tsx:23` call `parseTokenValue`) gives `['Oswald Tabular', 'var(--wzl-font-ui)']`. `serializeTokenValue` then writes `'Oswald Tabular', 'var(--wzl-font-ui)'`, because `var(...)` fails `BARE_FAMILY`. That quoted string is a family literally named "var(--wzl-font-ui)", so everything except digits falls to the browser default face instead of the UI face. `readFontStack` also splits at commas inside parentheses, so `var(--x, serif)` comes apart into two "families". It should leave a `var()` (or any function) bare and whole.
- evidence: read
- severity: medium
- fix: packages/theme/src/dtcg/value.ts
- size: function
- cause: font-stack reader/writer know only names, not `var()` functions
- confidence: sure

## namedThemeRef's `nth` has no index guard, so a negative or fractional index into an endless palette sequence hangs `colorSourceCss`
- where: packages/theme/src/colorSource.ts:113 (nth), :146 (namedThemeRef)
- scenario: a palette entry with an endless `colors` generator (paint documents these: "Stop early to read an endless sequence") and a ref `{ ref: 'series', index: -1 }`, for example an index computed as `i - 1` at `i = 0`, or `1.5`. `colorSourceCss` calls `namedThemeRef`, and its `nth` never sees `i++ === n`, so it iterates forever and freezes the page. paint's own `nth` (palette.ts:62) returns `undefined` for a non-integer or negative `n`, so `colorSourceLiteral` answers `null` for the same input. The two paths give two different answers to one question.
- evidence: read
- severity: medium
- fix: packages/theme/src/colorSource.ts
- size: line
- cause: duplicated `nth` without paint's integer/negative guard
- confidence: sure

## A subtree themed apart resets its font family but not its weight, so it keeps the page theme's weight
- where: packages/theme/src/fonts.css:16 (`:where([data-wzl-theme])`)
- scenario: `:root` sets `font-family: var(--wzl-font-ui)` and `font-weight: var(--wzl-font-weight-normal)`. A subtree under `applyTheme` with a theme whose face is, say, Inter with `font-weight-normal: 400` gets its own `font-family` from the `:where` rule. Its `font-weight` is still the computed 300 inherited from the page's Oswald theme, so the subtree's text renders at the wrong weight. The comment says the subtree is set "in its own theme's face", but only the family follows.
- evidence: read
- severity: low
- fix: packages/theme/src/fonts.css
- size: line
- cause: the theme-root rule restates the family but not the weight
- confidence: sure

## A DTCG mode named `by` corrupts every by-mode token that fromDtcg builds
- where: packages/theme/src/fromDtcg.ts:97 (tokenIn), :102 (modeNames)
- scenario: `modeNames` come straight from `doc.modes` keys and are never checked by `axisValueProblem`, which only runs on the `com.weasel.axes` extension. With a mode called `by`, `tokenIn` builds `{ by: 'mode' }` and then `setOwn(branch, 'by', token)` overwrites the axis key with a token object. `isByAxis` then fails, and the whole branch object is read as a token value. It should be rejected like the same value is through the extension.
- evidence: read
- severity: low
- fix: packages/theme/src/fromDtcg.ts
- size: line
- cause: mode names unvalidated outside the axes extension
- confidence: sure

## parseTokenValue turns a half-typed cubic-bezier with empty slots into zeros
- where: packages/theme/src/dtcg/value.ts:68 (parseTokenValue)
- scenario: while editing, the text `0.3,,,` (or `cubic-bezier(0.3, , , )`) splits into `['0.3','','','']`. `Number('')` is 0, so `parts.every(Number.isFinite)` passes and the value is stored as `[0.3, 0, 0, 0]`. The serialized text becomes `cubic-bezier(0.3, 0, 0, 0)`, which overwrites what the user was typing. The docstring promises that "a half-typed value stays editable".
- evidence: read
- severity: low
- size: line
- cause: `Number('')` read as 0
- confidence: sure

## The manifest says the `prop-row-h` hook's default is 20px; at the default density it is 24px
- where: packages/theme/src/generated/manifest.ts:250 (`--wzl-prop-row-h` entry)
- scenario: the description says "it is the panel's own field height, so it follows density — 20px at the default one". PropertyList.css:11 sets `--wzl-field-h: var(--wzl-prop-field-h, var(--wzl-control-h-sm))`, and `control-h-sm` is 24px at the default `comfortable` density (20px is `compact`'s). A docs page or token browser built from the manifest shows the wrong figure.
- evidence: read
- severity: low
- fix: packages/theme/src/hooks/panels.ts (source of the description), then regenerate
- size: line
- cause: stale description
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

<!-- done: 6 findings, files read: 28 -->
