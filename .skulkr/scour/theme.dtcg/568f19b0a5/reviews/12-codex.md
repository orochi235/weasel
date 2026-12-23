## Tint aliases can recurse indefinitely when converted to CSS
- where: packages/theme/src/colorSource.ts:96 (tintListCss)
- scenario: Use a tint list containing { ref: 'brand' } and a palette entry named brand whose color is { ref: 'tint' }. Reading the tint as CSS starts a fresh name lookup every time through the loop and overflows the stack instead of returning null for a cycle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tint expansion restarts reference traversal
- confidence: sure

## Axis names differing only by case overwrite each other's DOM attributes
- where: packages/theme/src/axes.ts:35 (axisNameProblem)
- scenario: Declare an axis named Theme. It passes validation but applyTheme's data-wzl-Theme assignment lowercases the attribute on HTML elements and overwrites data-wzl-theme with the axis value. The rule cannot match both values.
- evidence: read
- severity: medium
- fix: packages/theme/src/applyTheme.ts
- size: function
- cause: case-sensitive validation of HTML attribute names
- confidence: sure

## A primitive fallback vanishes in inherited modes
- where: packages/theme/src/fromDtcg.ts:107 (tokenIn)
- scenario: Import a document extending Weasel with a primitive fg and an override for light only. Dark is inherited and remains selectable, but the importer only builds the light branch. In dark the inherited Weasel fg wins instead of the document's primitive fg.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mode branches use document keys instead of merged axis values
- confidence: sure

## CSS variable expansion rejects valid uppercase VAR functions
- where: packages/theme/src/boxShadow.ts:53 (expandVars)
- scenario: Author a bevel shadow as 0 1px VAR(--wzl-shadow). CSS substitutes the custom property, while the canvas expansion leaves the function untouched and the shadow parser passes it on as a color.
- evidence: read
- severity: low
- fix:
- size: function
- cause: case-sensitive CSS function lookup
- confidence: sure

## Quoted generic font names become CSS keywords when edited
- where: packages/theme/src/dtcg/value.ts:53 (readFontStack)
- scenario: Parse a stack written as "serif", sans-serif, where the first item is a named family. The parser strips the quotes and serialization emits serif, sans-serif, changing the first item to the generic family.
- evidence: read
- severity: low
- fix:
- size: function
- cause: quoted family identity discarded
- confidence: sure

## Applying a theme before mounting into a shadow root leaves it unstyled
- where: packages/theme/src/applyTheme.ts:125 (applyTheme)
- scenario: Create a detached element, apply its theme, then append it inside a shadow root. The attributes travel with the element but the rule remains in the owner document's sheet, which cannot match inside the shadow root.
- evidence: read
- severity: medium
- fix: packages/theme/src/themeSheet.ts
- size: design
- cause: style root captured only at application
- confidence: sure

## CSS color callbacks can see a different answer from literal color callbacks
- where: packages/theme/src/colorSource.ts:122 (namedThemeRef)
- scenario: A palette entry brand uses a callback that reads resolve({ ref: 'brand' }) and falls back to another color when the read returns null. Literal resolution detects the active brand reference and returns null for the read. CSS resolution first calls the callback with a fresh resolver, allowing the inner invocation to compute a brand value and the outer invocation to observe it. A callback that can throw or do extra work on that branch will do so only on the CSS path.
- evidence: read
- severity: medium
- fix: packages/paint/src/palette.ts
- size: design
- cause: speculative reference walk uses a fresh recursion context
- confidence: sure

## Light mode highlight text has poor contrast against its fill
- where: packages/theme/src/highlight.module.css:13 (highlight)
- scenario: In light Weasel mode, a highlighted table or list item paints near-white #f5f5f6 text over bright teal #3ee1cb. The colors give roughly 1.5:1 contrast, making the emphasized label difficult to read.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: inverted foreground pairs with a fill that stays bright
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

<!-- done: 8 findings, files read: 30 -->
