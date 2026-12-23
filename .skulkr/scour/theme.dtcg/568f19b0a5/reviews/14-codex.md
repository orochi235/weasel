## Uppercase axis names collide with theme attributes in HTML
- where: packages/theme/src/axes.ts:37 (axisNameProblem)
- scenario: Import a theme with a `Theme` axis. Validation accepts it, then applyTheme stamps `data-wzl-Theme` over `data-wzl-theme` because HTML lowercases attribute names. The emitted selector can no longer match the theme name and axis value together. Two axes differing only by case collide the same way.
- evidence: read
- severity: medium
- fix: packages/theme/src/axes.ts
- size: function
- cause: axis validation uses case-sensitive names for case-insensitive HTML attributes
- confidence: sure

## Canvas variable expansion leaves uppercase VAR calls unresolved
- where: packages/theme/src/boxShadow.ts:53 (expandVars)
- scenario: A custom bevel token uses `0 1px VAR(--wzl-bevel-highlight)`. CSS recognizes the function and resolves the color, while expandVars returns the unresolved call, leaving the canvas shadow path without a literal color.
- evidence: read
- severity: low
- fix: packages/theme/src/boxShadow.ts
- size: line
- cause: case-sensitive function search
- confidence: sure

## A primitive disappears in an inherited mode omitted from the import
- where: packages/theme/src/fromDtcg.ts:106 (tokenIn)
- scenario: Import a document extending the default theme with a primitive `fg` of red and a light override of blue, giving only `modes.light`. The inherited dark mode is still selectable, but the generated branch has no dark entry and falls through to Weasel's foreground instead of the document's red primitive.
- evidence: read
- severity: medium
- fix: packages/theme/src/fromDtcg.ts
- size: function
- cause: mode branches enumerate document modes without inherited modes
- confidence: sure

## Declared modes with only primitive tokens disappear on import
- where: packages/theme/src/fromDtcg.ts:118 (fromDtcg)
- scenario: Import a standalone document with `extends: null`, constant primitives, and `com.weasel.axes` declaring light and dark with schemes. With no mode groups, the importer drops the mode axis. An app cannot select light or get its color scheme despite the axis declaration.
- evidence: read
- severity: medium
- fix: packages/theme/src/fromDtcg.ts
- size: function
- cause: declared mode values are reconstructed solely from mode group keys
- confidence: sure

## A tint alias loop overflows the CSS resolver stack
- where: packages/theme/src/colorSource.ts:101 (tintListCss)
- scenario: Use a tint list containing `{ ref: 'brand' }` and a palette whose brand aliases `{ ref: 'tint' }`. Literal resolution detects the repeated ref and returns null. CSS resolution repeatedly starts a fresh walk from the tint list until it throws a stack overflow.
- evidence: read
- severity: medium
- fix: packages/theme/src/colorSource.ts
- size: function
- cause: returning from the tint list into the CSS resolver resets traversal state
- confidence: sure

## Quoted generic-looking font names turn into generic families when edited
- where: packages/theme/src/dtcg/value.ts:52 (readFontStack)
- scenario: Read and save a font stack containing `'system-ui', serif`. The CSS editor parser removes the first family's quotes, then serialization writes `system-ui, serif`. CSS now selects its system UI generic family where the original selected a literal family named system-ui or fell back to serif.
- evidence: read
- severity: low
- fix: packages/theme/src/dtcg/value.ts
- size: function
- cause: parser discards quoting that changes CSS family semantics
- confidence: sure

## Alpha aliases of currentColor-based tokens fail on canvas
- where: packages/theme/src/currentColor.ts:21 (resolveCurrentColor)
- scenario: A custom theme adds a color alias of the built-in fg-muted token with alpha 0.5. The resolved value is a color-mix around the existing relative rgb(from currentColor ...) color. CSS can evaluate the combination, but colorSourceLiteral returns null after resolveCurrentColor rejects the nested form.
- evidence: read
- severity: medium
- fix: packages/theme/src/currentColor.ts
- size: function
- cause: resolution only recognizes currentColor when it appears in one top-level wrapper
- confidence: sure

## Moving an applied element into a shadow root strands its theme rule
- where: packages/theme/src/applyTheme.ts:124 (applyTheme)
- scenario: A caller styles a newly constructed element and then inserts it into a shadow root. The element carries all theme attributes but its rule was registered in the document sheet while detached. No rule reaches the shadow tree until the caller applies the theme again.
- evidence: read
- severity: medium
- fix: packages/theme/src/applyTheme.ts, packages/theme/src/themeSheet.ts
- size: design
- cause: application captures the style root once
- confidence: sure

## A wrapping tint index cannot round-trip through DTCG
- where: packages/theme/src/colorListItems.ts:51 (isSerializableItem)
- scenario: A theme tint list contains a ref to `tint` at index -1 and ends in a literal color. The runtime wraps -1 to the last tint, and toDtcg exports that ref. Importing the exported document rejects the index despite the documented wrapping behavior.
- evidence: read
- severity: medium
- fix: packages/theme/src/colorListItems.ts
- size: line
- cause: serializable ref validation uses a nonnegative index rule for the wrapping tint ref
- confidence: sure

## Scale definitions typecheck without exactly one sizing rule
- where: packages/theme/src/definition.ts:61 (ScaleDef)
- scenario: While switching a scale from linear to geometric, an author adds `ratio: 1.2` and leaves `step: 2`. The definition type accepts both and derivation reaches the exact-one check in the scale generator. The declared type also accepts a scale with neither rule.
- evidence: read
- severity: low
- fix: packages/theme/src/definition.ts
- size: design
- cause: independent optional properties model mutually exclusive rules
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
packages/theme/src/highlight.module.css
packages/theme/src/hooks.ts
packages/theme/src/hooks/canvas.ts

<!-- done: 10 findings, files read: 30 -->
