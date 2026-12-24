## A primitive fallback disappears in inherited modes
- where: packages/theme/src/fromDtcg.ts:103 (tokenIn)
- scenario: Import a theme with a primitive fg and a dark-only fg override, leaving the default Weasel base in place. In light mode the branch has no light leaf, so lookup takes the base theme's fg instead of the imported primitive fg.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: token branches enumerate document mode groups instead of effective mode values
- confidence: sure

## Mode metadata disappears when an import has no mode token groups
- where: packages/theme/src/fromDtcg.ts:123 (fromDtcg)
- scenario: Import a primitive-only theme whose axes extension selects light as the mode default. With the default Weasel base, the imported theme resolves as dark because mode is discarded when modes is empty. The declared axis and its light default should survive independently of where the tokens are grouped.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mode declarations reconstructed from token group names
- confidence: sure

## Theme application can stamp two axes onto the same HTML attribute
- where: packages/theme/src/axes.ts:35 (axisNameProblem)
- scenario: Import an axes extension with a Theme axis and a default value of compact. Validation accepts it. Applying the theme to an HTML element lowercases data-wzl-Theme and overwrites data-wzl-theme with compact. The generated selector then requires that single attribute to equal two different values.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: HTML attribute names normalized after case-sensitive validation
- confidence: sure

## Canvas shadow expansion drops usable var fallbacks
- where: packages/theme/src/boxShadow.ts:64 (expandVars)
- scenario: A shadow uses var(--wzl-edge, black), and the theme defines --wzl-edge as var(--wzl-missing). The browser uses black because the edge custom property is invalid, but expansion throws at the inner reference and discards the outer fallback. The same happens when the edge variable has a cycle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback selected before recursively resolving the referenced value
- confidence: sure

## Editing a font stack turns a quoted family into a generic fallback
- where: packages/theme/src/dtcg/value.ts:50 (readFontStack)
- scenario: A theme editor parses and saves the CSS font stack "system-ui", serif. Quotation means the first entry is an installed family name. Parsing strips its quotes and serialization emits system-ui, serif, where the first entry instead selects the system UI generic.
- evidence: read
- severity: low
- fix:
- size: function
- cause: quoted family identity lost during parsing
- confidence: sure

## A palette alias to a tint can overflow the CSS resolver's stack
- where: packages/theme/src/colorSource.ts:101 (tintListCss)
- scenario: Use a tint list containing { ref: 'series' } and a palette entry named series whose color is { ref: 'tint', index: 0 }. colorSourceLiteral detects the cycle and returns null. colorSourceCss follows series to tint, reads the list, and starts another CSS lookup of series with an empty visited set, repeating until the stack overflows.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tint recursion restarts cycle tracking
- confidence: sure

## A CSS color reference drops tokens containing var() or color-mix()
- where: packages/theme/src/colorSource.ts:108 (themeRefCss)
- scenario: Define a color pin brand as color-mix(in srgb, red 50%, blue) and use { ref: 'brand' } for a CSS-facing color. colorSourceCss returns null because tokenLiteral requires an offline parser to read the value. The browser can render the existing --wzl-brand property, which the equivalent explicit { ref: '--wzl-brand' } emits successfully.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: CSS reference eligibility coupled to offline color parsing
- confidence: sure

## Blending Weasel modes snaps muted text opacity at the midpoint
- where: packages/theme/src/blendTheme.ts:37 (blendColors)
- scenario: Blend the built-in theme with equal dark and light weights. Its fg-muted values are relative currentColor colors at alpha 0.70 and 0.78. The paint parser rejects both, so the result uses alpha 0.70 under dark-first weights and snaps to 0.78 as light takes the lead. These two compatible relative colors should interpolate their alpha while continuing to follow the local foreground.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: relative color tokens fall through to discrete blending
- confidence: sure

## A scale declaration can omit its rule or specify several rules
- where: packages/theme/src/definition.ts:61 (ScaleDef)
- scenario: A typed theme author can set base, steps, step and ratio together while converting a linear scale to a geometric one. The declaration type accepts it even though the documented API requires exactly one rule and derivation cannot use the declaration.
- evidence: read
- severity: low
- fix:
- size: design
- cause: mutually exclusive rules represented as optional properties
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
