## Tint aliases can recurse indefinitely on the CSS path
- where: packages/theme/src/colorSource.ts:96 (tintListCss)
- scenario: Set the tint list to [{ ref: 'brand' }] and palette entry brand to { ref: 'tint' }. Resolving tint as CSS repeatedly starts a fresh namedThemeRef walk via tintListCss and eventually throws a stack overflow. The cyclic reference should resolve to null.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cycle tracking resets at the tint list
- confidence: sure

## Case variants of axis names collide on HTML elements
- where: packages/theme/src/axes.ts:35 (axisNameProblem)
- scenario: A theme can declare an axis named Theme. On an HTML element its setAttribute call overwrites data-wzl-theme with the axis value, so the rule no longer matches. Density and density similarly collapse to one attribute.
- evidence: read
- severity: medium
- fix: packages/theme/src/applyTheme.ts, packages/theme/src/axes.ts
- size: design
- cause: case-sensitive validation for case-insensitive attribute names
- confidence: sure

## A primitive fallback disappears in inherited modes omitted by the document
- where: packages/theme/src/fromDtcg.ts:96 (fromDtcg)
- scenario: Import against the default Weasel base, with a primitive accent of red and a light-only accent override of blue. Light resolves blue, but dark has no branch in the imported accent and falls back to Weasel's accent. Dark should take the imported red primitive before consulting the parent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: branches enumerate document modes without inherited modes
- confidence: sure

## Quoted generic-looking font names change meaning after an editor round trip
- where: packages/theme/src/dtcg/value.ts:28 (readFontStack)
- scenario: Parse a font stack of 'serif', Arial for a custom installed family literally named serif. The parser strips the quotes and the serializer emits serif, Arial, so CSS selects a generic serif family ahead of Arial instead of looking up the named family.
- evidence: read
- severity: low
- fix:
- size: function
- cause: quote semantics lost during font-stack parsing
- confidence: sure

## The DTCG importer accepts numeric token types
- where: packages/theme/src/dtcg/flatten.ts:45 (flattenTokens)
- scenario: Import a JSON token whose inherited group $type is 42 and whose $value is a scalar. Import accepts it and returns a Theme whose RawToken.type is a number despite the declared string type. The importer should reject the malformed metadata at the boundary.
- evidence: read
- severity: low
- fix:
- size: line
- cause: truthiness check on untyped input
- confidence: sure

## A defined custom property with invalid dependencies prevents its outer fallback from resolving
- where: packages/theme/src/boxShadow.ts:49 (expandVars)
- scenario: Expand var(--shadow-color, black) with --shadow-color set to var(--optional-color) and no optional color supplied. A browser uses black because --shadow-color has an invalid computed value. expandVars throws while expanding the inner reference and never uses black.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback only considered before recursive expansion
- confidence: sure

## A scale can specify multiple spacing formulas
- where: packages/theme/src/definition.ts:61 (ScaleDef)
- scenario: A theme definition with steps ['sm', 'md'], base 8, step 4 and ratio 2 typechecks even though the scale evaluator rejects the two formulas at runtime. The type should reject the combination.
- evidence: read
- severity: low
- fix:
- size: design
- cause: mutually exclusive formulas modeled as independent optional fields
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

<!-- done: 7 findings, files read: 30 -->
