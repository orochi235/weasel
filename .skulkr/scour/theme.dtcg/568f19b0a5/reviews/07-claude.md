# Findings: theme.part1

## A subtree themed apart keeps the page's font weight
- where: packages/theme/src/fonts.css:16 (`:where([data-wzl-theme])` rule)
- scenario: `:root` sets `font-weight: var(--wzl-font-weight-normal)`. That resolves to a number at `:root` and is inherited as that number. A subtree that `applyTheme` gives another theme with a different `font-weight-normal` (the bevel themes, or any `defineTheme` pin) therefore shows the page theme's weight. The rule's own comment says the same about the face, which is why it restates `font-family` for `[data-wzl-theme]`, but it does not restate `font-weight`. Expected: the subtree's text uses its own theme's normal weight.
- evidence: read
- severity: medium
- fix: packages/theme/src/fonts.css
- size: line
- cause: font-weight left out of the per-theme restatement
- confidence: sure

## fromDtcg silently drops every token in a nested DTCG group
- where: packages/theme/src/dtcg/flatten.ts:34 (flattenTokens), packages/theme/src/dtcg/resolve.ts:9 (refTarget)
- scenario: `flattenTokens` reads only one group level and skips any child without `$value` (`if (!isToken(node)) continue;`). Design-tool exports usually nest groups, e.g. `{ color: { brand: { primary: { $value: '#f00' } } } }`, and `fromDtcg` is documented as the path for such files. On that file, `brand.primary` is dropped with no error, so the theme loads without it and falls back to the base theme's tokens. A reference such as `{color.brand.primary}` resolves to `brand.primary` (only the first dot is stripped), which then throws "not defined". Expected: either nested groups are read, or they are rejected with an error.
- evidence: read
- severity: medium
- fix: packages/theme/src/dtcg/flatten.ts, packages/theme/src/dtcg/resolve.ts
- size: function
- cause: one-level group walk that silently skips non-token children
- confidence: sure

## parseTokenValue fills a half-typed cubic-bezier with zeros
- where: packages/theme/src/dtcg/value.ts:65 (parseTokenValue)
- scenario: `Number('')` is 0, so a blank part counts as a finite number. While someone types `0.32, 0, 0.67, ` (about to enter the 4th number), the text splits into four parts and parses to `[0.32, 0, 0.67, 0]`. It is saved and written back as `cubic-bezier(0.32, 0, 0.67, 0)`, so the edit jumps under the cursor. `, , , ` likewise becomes `[0,0,0,0]`. The doc says text that does not parse is kept as text so a half-typed value stays editable. Also, x values outside 0–1 (e.g. `2, 0, 1, 1`) are accepted as an array, though CSS rejects that `cubic-bezier()`.
- evidence: read
- severity: medium
- size: line
- cause: empty string coerces to 0; no x-range check
- confidence: sure

## A malformed axis makes applyTheme throw, where every other axis helper tolerates it
- where: packages/theme/src/applyTheme.ts:59 (warnUnknownAxisChoice)
- scenario: `fullAxisChoice`, `mergeAxes` and `enumerateAxisChoices` read values through `valuesOf`, and `axisScheme` uses `def.values ?? {}`. That way an axis loaded malformed (ruled 2026-11-11: reported, and the rest still derives) gives no values. Here, `Object.hasOwn(def.values, value)` runs on the raw def. A theme whose axis `density` has no `values` object (or is a non-object), applied with `{ density: 'compact' }`, throws a TypeError from `applyTheme` instead of warning and applying.
- evidence: read
- severity: low
- size: line
- cause: raw `def.values` read instead of the guarded `valuesOf`
- confidence: likely

## Font-numeric's description says the tabular face has only digits and the figure space; it also has + and −
- where: packages/theme/src/generated/manifest.ts:174 (`--wzl-font-numeric` entry; same text in generated/themes.ts and tokens.css)
- scenario: the description says "Oswald Tabular carries only 0-9 and the figure space (U+2007); every other character falls through". But `faces.css` declares `unicode-range: U+002B, U+0030-0039, U+2007, U+2212`, and `fonts/README.md` says the face holds plus and minus centered at digit width. So a reader who expects + and − to fall back to the UI face is wrong.
- evidence: read
- severity: low
- fix: packages/theme/themes/weasel.json (then regenerate)
- size: line
- cause: stale description
- confidence: sure

## parseTokenValue throws on a font-family escape past U+10FFFF
- where: packages/theme/src/dtcg/value.ts:41 (readFontStack)
- scenario: editing a fontFamily token to `'\FFFFFF'` (or any 6-hex escape above 10FFFF) calls `String.fromCodePoint(0xFFFFFF)`, which throws a RangeError out of `parseTokenValue`. That function's job is to keep text that does not parse as text. CSS reads such an escape as U+FFFD.
- evidence: read
- severity: low
- size: line
- cause: unclamped code point
- confidence: sure

## fontStack quotes an already-quoted family a second time
- where: packages/theme/src/dtcg/value.ts:11 (fontStack)
- scenario: a fontFamily array item written with its quotes, e.g. `["'Helvetica Neue'", "sans-serif"]` (common in hand-written or exported token files), is not a bare identifier. It is wrapped and escaped as `'\'Helvetica Neue\''`, which names a family that includes the quote characters, so the font never matches. Expected: an item already quoted whole is emitted as it is (readFontStack already strips such quotes on the way in).
- evidence: read
- severity: low
- size: line
- cause: no check for an already-quoted name
- confidence: sure

## fromDtcg does not validate mode names as axis values
- where: packages/theme/src/fromDtcg.ts:93 (fromDtcg, modeNames / tokenIn)
- scenario: axis values from `com.weasel.axes` go through `axisValueProblem`, but mode names taken from `doc.modes` keys do not. A document with a mode group named `by` gives `tokenIn` a branch where `setOwn(branch, 'by', t)` overwrites the branch's own `by: 'mode'` key with a token object. `pick` then stops treating it as a by-axis value and returns that object as the token for every mode. Expected: the same "reserved" error the extension path throws.
- evidence: read
- severity: low
- size: line
- cause: one validation path for axis values, skipped for mode keys
- confidence: sure

## The manifest's `group` for info differs from the other status colors, against its documented "name-prefix group"
- where: packages/theme/src/generated/manifest.ts:103 (`--wzl-info-base`, `--wzl-info`)
- scenario: `TokenManifestEntry.group` is documented as "the name-prefix group it belongs to". Yet `--wzl-danger-base`, `--wzl-warning-base` and `--wzl-success-base` (and their aliases) are in group `status`, while `--wzl-info-base`/`--wzl-info` are in group `info`. A token browser that groups by `group` therefore shows info apart from its siblings. Neither rule (name prefix, or status family) produces this split.
- evidence: read
- severity: low
- fix: packages/theme/scripts/build-tokens.ts or packages/theme/themes/weasel.json (then regenerate)
- size: line
- cause: inconsistent group source for status tokens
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
