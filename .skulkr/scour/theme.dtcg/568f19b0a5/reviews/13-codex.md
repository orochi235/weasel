## A mode missing from the document loses the document's primitive fallback
- where: packages/theme/src/fromDtcg.ts:106 (fromDtcg)
- scenario: Import a primitive bg of #fff and a dark bg override of #111 while extending the built-in theme. With no light block in the document, selecting the inherited light mode takes the base theme's bg instead of the document's #fff.
- evidence: read
- severity: medium
- size: function
- cause: mode branches enumerate document modes only
- confidence: sure

## Mixed-case axes can overwrite the theme stamp or each other
- where: packages/theme/src/axes.ts:35 (axisNameProblem)
- scenario: Define an axis named Theme with value classic and apply the theme named custom to an HTML element. The axis passes validation, but setAttribute lowercases its attribute to data-wzl-theme and overwrites custom. The rule still requires data-wzl-theme to equal custom.
- evidence: read
- severity: medium
- fix: packages/theme/src/axes.ts
- size: function
- cause: case-sensitive validation of case-insensitive HTML attributes
- confidence: sure

## Uppercase VAR stays unresolved in canvas shadows
- where: packages/theme/src/boxShadow.ts:53 (expandVars)
- scenario: A theme author writes 0 1px 2px VAR(--wzl-fg) for a shadow. CSS substitutes the foreground, but expandVars returns the original text and the shadow parser hands the unresolved color to canvas.
- evidence: read
- severity: low
- size: function
- cause: case-sensitive function search
- confidence: sure

## Highlighted labels have low contrast in the built-in light mode
- where: packages/theme/src/highlight.module.css:13 (.highlight)
- scenario: Apply the exported highlight class to a current list label in light mode. Its near-white #f5f5f6 text sits on #3ee1cb teal, around 1.5:1 contrast, so the highlight makes ordinary labels difficult to read.
- evidence: read
- severity: medium
- size: design
- cause: foreground is chosen by mode rather than for the secondary fill
- confidence: sure

## DTCG aliases can silently resolve through the wrong group
- where: packages/theme/src/dtcg/resolve.ts:15 (refTarget)
- scenario: Import a color token named gap only in the dimension group as a 4px dimension, and use {color.gap} as a color token's value. The missing color path resolves to 4px, which drops the color at use, instead of reporting the missing alias target.
- evidence: read
- severity: low
- fix: packages/theme/src/dtcg/flatten.ts, packages/theme/src/fromDtcg.ts
- size: design
- cause: qualified aliases discard their group before lookup
- confidence: sure

## Color references drop valid theme colors written with var()
- where: packages/theme/src/colorSource.ts:54 (tokenLiteral)
- scenario: Pin a color token badge to var(--wzl-accent) and use { ref: 'badge' } in a tint list. The browser can render the token, but colorSourceLiteral cannot parse the unexpanded var(), and colorSourceCss also refuses to emit var(--wzl-badge) because it uses the same literal check.
- evidence: read
- severity: medium
- size: function
- cause: raw custom property references reach the literal parser
- confidence: sure

## A fallback that refers to an invalid custom property never reaches its fallback color
- where: packages/theme/src/boxShadow.ts:62 (expandVars)
- scenario: Render a shadow with var(--wzl-custom-shadow, #000) after pinning custom-shadow to var(--wzl-missing). CSS uses #000 because the referenced property is invalid at computed-value time. The canvas expansion throws when it reaches the missing inner property.
- evidence: read
- severity: medium
- size: function
- cause: fallback is selected only for an absent key
- confidence: sure

## Imported font stacks lose quoted generic family names
- where: packages/theme/src/dtcg/value.ts:49 (readFontStack)
- scenario: Edit a font stack as "serif", sans-serif, where the first entry intentionally names a font called serif. Parsing strips the quotes and serialization emits serif, sans-serif, changing the first entry to the browser's generic family.
- evidence: read
- severity: low
- size: function
- cause: parsing discards the distinction between a quoted name and a generic keyword
- confidence: sure

## DTCG imports accept a non-string token type
- where: packages/theme/src/dtcg/flatten.ts:44 (flattenTokens)
- scenario: Pass a document with a group declaring $type: 1 and a string $value for its token. The document shape accepts the group and flattenTokens returns a RawToken with a numeric type. Runtime serialization silently treats it as an unknown type and a later export groups it under "1" with numeric metadata.
- evidence: read
- severity: low
- size: line
- cause: truthiness check in place of type validation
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

<!-- done: 9 findings, files read: 30 -->
