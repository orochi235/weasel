## parseTokenValue reads an empty cubic-bezier part as 0, so a half-typed value becomes a curve
- where: packages/theme/src/dtcg/value.ts:63 (parseTokenValue)
- scenario: a person editing an easing token types `0.3, 0, 0.6,` (trailing comma on the way to the fourth number). `split(',')` gives four parts, the last `''`, and `Number('')` is 0, so it returns `[0.3, 0, 0.6, 0]` instead of keeping the text; the editor re-serializes `cubic-bezier(0.3, 0, 0.6, 0)` under the cursor. Same for `0.3,,0.6,1`. It also accepts x1/x2 outside 0–1 (`2, 0, 1, 1`), which CSS rejects, so the declaration drops. Should keep such text as text, as the docstring promises.
- evidence: read
- severity: medium
- fix: packages/theme/src/dtcg/value.ts
- size: line
- cause: Number('') is 0; no blank-part or x-range check
- confidence: sure

## flattenTokens silently drops tokens in nested groups and tokens at the document root
- where: packages/theme/src/dtcg/flatten.ts:32 (flattenTokens)
- scenario: a DTCG export from a design tool nests groups (`{ color: { brand: { primary: { $value, $type } } } }`), or puts a token at the top level. The inner loop skips any node without `$value` (`if (!isToken(node)) continue`), and a root token's own keys all start with `$`, so those tokens vanish with no error; `fromDtcg`, documented as the path "for tokens exported by a design tool", loads a theme missing them and every lookup falls back to the base theme. Should either flatten deeper or throw naming the unread group.
- evidence: read
- severity: medium
- fix: packages/theme/src/dtcg/flatten.ts
- size: function
- cause: one level of grouping assumed; unrecognized nodes skipped silently
- confidence: sure

## A GeneratedColors list ignores gates that vary by axis or name a seed
- where: packages/theme/src/colorListItems.ts:52 (generatedColors)
- scenario: `GeneratedColors.gates` is typed `CategoricalRampDef['gates']`, i.e. `Varying<Record<string, Varying<number|string>>>`. A list `{ generate: { count: 6, gates: { by: 'mode', dark: { minContrast: 4 }, light: { minContrast: 3 } } } }` spreads `by`/`dark`/`light` into the generator's constraints, which ignores them, so the gates are silently dropped; an inner by-axis or `{seeds.x}` value is passed through unresolved. Should pick the gates at the context's selection (or narrow the type to plain values).
- evidence: read
- severity: low
- fix: packages/theme/src/colorListItems.ts
- size: function
- cause: varying type accepted but never picked
- confidence: likely

## readFontStack throws on a CSS escape past U+10FFFF
- where: packages/theme/src/dtcg/value.ts:40 (readFontStack)
- scenario: `parseTokenValue('fontFamily', "'\\ffffff'")` calls `String.fromCodePoint(0xffffff)`, which throws RangeError, where the function promises to keep unparseable text as text; CSS reads such an escape (and `\0`) as U+FFFD.
- evidence: read
- severity: low
- fix: packages/theme/src/dtcg/value.ts
- size: line
- cause: unclamped code point
- confidence: sure

## blendTheme blends integer-only tokens into fractions CSS rejects
- where: packages/theme/src/blendTheme.ts:33 (blendNumbers)
- scenario: a theme whose `z-modal` is 1000 in one mode and 1100 in another, blended at 0.5, gives `1050`, fine, but at 0.3 gives `1030`, and at weights like 1/3 `1033.3333` — `z-index` accepts only integers, so the property reading `var(--wzl-z-modal)` becomes invalid at computed time and the layer falls to `auto`. Unitless numbers of `number` type are mixed with no regard for integer tokens (z-*, also any `order`/count token).
- evidence: read
- severity: low
- fix: packages/theme/src/blendTheme.ts
- size: function
- cause: all unitless numbers treated as continuous
- confidence: likely

## colorAt / colorCssAt answer undefined for a non-finite index
- where: packages/theme/src/colorListItems.ts:43 (wrap)
- scenario: `colorAt(list, NaN)` (an index computed from an empty series, `indexOf` math gone wrong, or `Infinity`) makes `wrap` return NaN, so `colors[NaN]` is `undefined` and `colorAt` returns `undefined` typed as `string` instead of throwing as documented ("Throws on an item nothing answers"); a ramp list builds `--wzl-swatch-undefined`.
- evidence: read
- severity: low
- size: line
- cause: no finite check in wrap
- confidence: sure

## fromDtcg accepts a mode named "by", which corrupts every by-mode token
- where: packages/theme/src/fromDtcg.ts:104 (fromDtcg, tokenIn)
- scenario: axes from `$extensions` are checked with `axisValueProblem`, but mode names taken from `doc.modes` keys are not. A doc with `modes: { by: {...}, dark: {...} }` makes `tokenIn` build `{ by: 'mode' }` and then `setOwn(branch, 'by', token)`, overwriting the axis key with a token object, so `isByAxis` fails and the branch is read as one malformed RawToken. Should reject the name like the extension path does.
- evidence: read
- severity: low
- fix: packages/theme/src/fromDtcg.ts
- size: line
- cause: mode names not validated
- confidence: sure

## A static data-wzl-theme='weasel' nested in an applyTheme subtree keeps the outer theme's invariant tokens
- where: packages/theme/src/generated/tokens.css:282 (`:where([data-wzl-theme='weasel'])` block)
- scenario: the weasel defaults block redeclares only axis-varying tokens, plus whatever build-time themes change. Under a root given a runtime theme by `applyTheme` (e.g. a `fromDtcg` theme that changes `--wzl-gray-*`, `--wzl-radius-*`, `--wzl-scrim`), a child marked `data-wzl-theme="weasel"` inherits that theme's values for every invariant token (and `--wzl-surface: var(--wzl-gray-800)` resolved at `:root`, so surfaces keep the root's grays), so the island does not reset to weasel. The emitter's reset rule (emit/css.ts "Every theme declares… whatever any non-default theme changes") only knows build-time themes.
- evidence: read
- severity: low
- fix: packages/theme/src/engine/emit/css.ts
- size: function
- cause: reset set computed from build-time themes only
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

<!-- done: 8 findings, files read: 28 -->
