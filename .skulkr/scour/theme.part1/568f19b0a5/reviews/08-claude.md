## fromDtcg takes the base theme's mode default even when the document has no mode of that name
- where: packages/theme/src/fromDtcg.ts:113 (fromDtcg, defaultMode)
- scenario: a design-tool export with modes `Light`/`Dark` (or `day`/`night`) and no `defaultMode`, extending weasel. `defaultMode` becomes `inherited` = `'dark'`, which passes the "default is one of its values" check only because weasel's merged axis has `dark`. At the default selection every token the document varies by mode has no `dark` branch, so `pick` fails and the token shows weasel's dark value instead of the document's own; the document's own modes are only reached when a caller names them. The inherited default should apply only when it is one of `modeNames` (else `modeNames[0]` / `dark` as now).
- evidence: read
- severity: medium
- size: line
- cause: inherited default preferred over the document's own mode names
- confidence: sure

## fromDtcg never checks mode names, so a mode named `by` corrupts every mode-varying token
- where: packages/theme/src/fromDtcg.ts:99 (fromDtcg, tokenIn / modeNames)
- scenario: `modes: { by: {...}, dark: {...} }`. `tokenIn` builds `{ by: 'mode' }` then `setOwn(branch, 'by', token)` overwrites the axis key with the token object, so `isByAxis` is false and the branch reads as a plain token whose value is the whole branch. docs/unruled.md (2026-11-22) rules that `fromDtcg` throws on an axis value named `by`, but only `$extensions` axes go through `axisValueProblem`; mode names taken from `doc.modes` keys never do.
- evidence: read
- severity: low
- size: line
- cause: mode names skip axisValueProblem
- confidence: sure

## flattenTokens silently drops every token nested more than one group deep
- where: packages/theme/src/dtcg/flatten.ts:36 (flattenTokens)
- scenario: a DTCG export shaped `{ color: { gray: { 100: { $value: '#eee' } } } }` (the usual Tokens Studio / Figma shape, and DTCG allows nested groups). `gray` is not a token, so `continue` skips it with no error; `fromDtcg` returns a theme missing every such token, with nothing telling the caller. A reference to one (`{color.gray.100}`) then fails in `refTarget` as `gray.100`, "not defined". It should either recurse (taking the leaf name, inheriting `$type`) or throw naming the group.
- evidence: read
- fix: packages/theme/src/dtcg/flatten.ts, packages/theme/src/dtcg/resolve.ts
- severity: medium
- size: function
- cause: one-level walk with silent skip
- confidence: sure

## A themed subtree resets font-family to its theme's face but keeps the page's font-weight
- where: packages/theme/src/fonts.css:15 (`:where([data-wzl-theme])`)
- scenario: the page's `:root` sets `font-weight: var(--wzl-font-weight-normal)` (300 in weasel). A subtree under `applyTheme` with a theme whose `font-weight-normal` is 400 gets its own `font-family` (the rule's own comment: the inherited value "resolved the page's tokens") but inherits the computed 300, so its text is set in the wrong weight. The same reasoning applies to `font-weight`, which the rule leaves out.
- evidence: read
- severity: low
- size: line
- cause: rule restates one of two inherited root properties
- confidence: sure

## GeneratedColors accepts a by-axis `gates`, which colorAt spreads into the generator unpicked
- where: packages/theme/src/colorListItems.ts:52 (generatedColors)
- scenario: `GeneratedColors.generate.gates` is typed `CategoricalRampDef['gates']`, i.e. `Varying<Record<string, Varying<number|string>>>`. A caller copying a ramp's gates `{ by: 'mode', dark: {...}, light: {...} }` (type-checks) gets `{ ...DEFAULT_CONSTRAINTS, by: 'mode', dark: {...}, light: {...} }`: every real gate silently takes its default. Either the type should be the plain record or the value should be picked against a selection.
- evidence: read
- severity: low
- size: function
- cause: Varying type with no pick
- confidence: likely

## colorAt on a ramp list answers undefined rather than throwing when the resolved theme lacks the step
- where: packages/theme/src/colorList.ts:31 (colorAt)
- scenario: `colorAt({ ramp: 'swatch' }, 0, { theme: themeWithCustomRamp, resolved: resolveTheme(weaselTheme) })`, or any ctx whose `resolved` does not hold `--wzl-<ramp>-<step>` (a ramp a theme declares in `ramps` but whose tokens were pinned away): returns `undefined` typed as `string`, where the doc says it "Throws on an item nothing answers" and every other branch goes through `answered`. A canvas then draws with `undefined` as a fillStyle.
- evidence: read
- severity: low
- size: line
- cause: ramp branch skips `answered`
- confidence: sure

## readFontStack throws on an out-of-range hex escape in half-typed text
- where: packages/theme/src/dtcg/value.ts:38 (readFontStack, via parseTokenValue)
- scenario: a person editing a fontFamily types `'\110000'` (or any hex escape above 10FFFF) inside a quoted name: `String.fromCodePoint(0x110000)` throws a RangeError out of `parseTokenValue`, whose contract is that unparseable text "is kept as text rather than thrown away". CSS reads such an escape as U+FFFD.
- evidence: read
- severity: low
- size: line
- cause: unclamped code point
- confidence: sure

## parseTokenValue reads empty cubicBezier fields as 0
- where: packages/theme/src/dtcg/value.ts:65 (parseTokenValue)
- scenario: half-typed `cubic-bezier(0.3, , , 1)` or `,,,` splits into four parts; `Number('')` is 0, so it is stored as `[0.3, 0, 0, 1]` / `[0, 0, 0, 0]` instead of being kept as text. Also x values outside 0–1 (`1.5, 0, 0, 1`) are accepted and serialize to an invalid `cubic-bezier()`, which drops the declaration.
- evidence: read
- severity: low
- size: line
- cause: Number('') is 0; no x-range check
- confidence: sure

## font-numeric's description says Oswald Tabular carries only digits and the figure space; its face also maps + and −
- where: packages/theme/src/generated/manifest.ts:183 (TOKEN_MANIFEST `--wzl-font-numeric`)
- scenario: faces.css declares `unicode-range: U+002B, U+0030-0039, U+2007, U+2212`, so `+` and `−` also come from the tabular face. A reader trusting the description expects signs to fall through to the UI face. The source description lives in the theme JSON.
- evidence: read
- fix: packages/theme/themes/weasel.json (then regenerate)
- severity: low
- size: line
- cause: description not updated with unicode-range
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

<!-- done: 9 findings, files read: 28 -->
