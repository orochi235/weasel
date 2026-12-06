## fromDtcg drops the base theme's color-scheme for every mode a document declares without the axes extension
- where: packages/theme/src/fromDtcg.ts:115 (fromDtcg, modeAxis)
- scenario: a design-tool DTCG document with `modes: { dark: {...}, light: {...} }` and no `$extensions["com.weasel.axes"]`, extending `weaselTheme` (the default). `modeAxis.values` becomes `{ dark: {}, light: {} }`, and `mergeAxes` lets the child's value entries win, so the merged `mode` axis has no `scheme` on either value. `axisScheme` then answers undefined and `applyTheme` writes no `color-scheme`. The themed subtree inherits the page's scheme: in light mode under a dark page, native controls and scrollbars render dark. It should keep the inherited `{ scheme: 'dark' }` / `{ scheme: 'light' }` for a mode the base already declares. The same happens when the extension exists but its `mode.values` leaves out a mode the document names.
- evidence: read (fromDtcg.ts:113-125, axes.ts mergeAxes and axisScheme)
- severity: medium
- fix: packages/theme/src/fromDtcg.ts
- size: line
- cause: an empty `{}` value entry overrides the parent's entry in mergeAxes
- confidence: sure

## flattenTokens silently drops every token inside a nested group
- where: packages/theme/src/dtcg/flatten.ts:35 (flattenTokens)
- scenario: a DTCG document shaped `{ color: { gray: { "100": { $value: "#eee" } } } }`, the nesting most design-tool exports use. The inner loop sees `gray` and `isToken` is false, so it `continue`s and none of its tokens load, with no error. `fromDtcg` then quietly falls back to the base theme's values for them. It should either recurse (reading the leaf name as the token name) or throw, naming the nested group.
- evidence: read
- severity: medium
- size: function
- cause: one level of group assumed, and anything else skipped instead of refused
- confidence: sure

## fonts.css gives a separately themed subtree its own font-family but leaves it the page's font-weight
- where: packages/theme/src/fonts.css:16 (`:where([data-wzl-theme])`)
- scenario: the page runs weasel (`--wzl-font-weight-normal: 300`), and a subtree is themed with a theme whose `font-weight-normal` is 400. `:root` resolved `font-weight: var(--wzl-font-weight-normal)` against the page's tokens, so the subtree inherits 300. The fix the comment describes for font-family applies just as much to weight, and only family was redeclared. The rule should also set `font-weight: var(--wzl-font-weight-normal)`.
- evidence: read
- severity: low
- size: line
- cause: font-family redeclared on the theme root, font-weight not
- confidence: sure

## parseTokenValue turns blank cubic-bezier parts into 0 instead of keeping half-typed text
- where: packages/theme/src/dtcg/value.ts:72 (parseTokenValue)
- scenario: while typing an easing, the editor holds `0.32, 0, 0.67, ` or `cubic-bezier(,,,)`. `Number('')` is 0, which is finite, so these come back as `[0.32, 0, 0.67, 0]` and `[0, 0, 0, 0]`. A controlled field re-serializes the value and fills in the user's unfinished entry. The doc promises that "text that does not parse ... is kept as text". An empty part should count as not parsed.
- evidence: read
- severity: low
- size: line
- cause: Number('') === 0 treated as a number
- confidence: sure

## readFontStack throws a RangeError on an out-of-range hex escape in edited text
- where: packages/theme/src/dtcg/value.ts:37 (readFontStack, via parseTokenValue)
- scenario: a person types `'\ffffff'` into a fontFamily field. `String.fromCodePoint(0xffffff)` throws, and the editor's parse throws instead of keeping the text. CSS reads an escape past U+10FFFF (or 0) as U+FFFD. The fix maps 0 and values above 0x10FFFF to U+FFFD.
- evidence: read
- severity: low
- size: line
- cause: unchecked code point passed to fromCodePoint
- confidence: sure

## colorAt on a ramp list returns undefined rather than throwing when the resolved theme lacks the step's token
- where: packages/theme/src/colorList.ts:31 (colorAt)
- scenario: a theme loaded by `fromDtcg` whose `com.weasel.ramps` lists `swatch: [a, b]` while its tokens lack `swatch-a`. `colorAt({ ramp: 'swatch' }, 0, ctx)` returns `undefined`, typed as `string`, and that reaches a canvas fillStyle. The doc says it "Throws on an item nothing answers", and the non-ramp path does throw through `answered`.
- evidence: read
- severity: low
- size: line
- cause: ramp branch skips the `answered` check
- confidence: sure

## parseBoxShadow reads `NONE` / `None` as a layer and throws
- where: packages/theme/src/boxShadow.ts:76 (parseBoxShadow)
- scenario: a theme pins `bevel-raised: "None"`. CSS keywords are case-insensitive, so the browser draws no shadow, but `parseBoxShadow` compares case-sensitively. It then treats `None` as a color with no lengths and throws `cannot read "None"`, which breaks the canvas reader the browser had no trouble with. The `inset` check right below already lowercases.
- evidence: read
- severity: low
- size: line
- cause: case-sensitive keyword compare
- confidence: sure

## tokens.css's theme block leaves out mode-invariant tokens, so a static `data-wzl-theme='weasel'` subtree inside another theme inherits that theme's primitives
- where: packages/theme/src/generated/tokens.css:252 (`:where([data-wzl-theme='weasel'])`)
- scenario: the page root has another theme applied by `applyTheme`, which declares its own `--wzl-gray-*`, `--wzl-radius-*`, `--wzl-font-ui`, `--wzl-swatch-*` and so on. A subtree marked `data-wzl-theme="weasel"` matches only this block, which redeclares just the tokens that vary by an axis. Its `--wzl-surface: var(--wzl-gray-800)` then resolves against the outer theme's gray, and its fonts, radii and swatches are the outer theme's too. The weasel block should declare the theme's whole token set, as `applyTheme`'s rule does.
- evidence: read
- severity: low
- fix: packages/theme/src/engine/emit/css.ts, packages/theme/src/generated/tokens.css
- size: function
- cause: emitter assumes `:root` supplies invariants beneath every theme root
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
