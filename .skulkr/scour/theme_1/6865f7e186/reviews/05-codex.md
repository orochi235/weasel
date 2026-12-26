## Same-name themes with differently cased axis names can share a variant and leak tokens
- where: packages/theme/src/apply/themeSheet.ts:143 (holdRule)
- scenario: Apply two standalone themes named "editor" to sibling HTML elements. One declares axis "density", the other "Density", and both choose "compact" with different token values. Each theme passes axis validation on its own. HTML folds both attributes to data-wzl-density, so both selectors match both elements. The variant allocator compares the original case-sensitive axis names and gives both rules variant 0, letting the later rule's tokens win on both elements.
- evidence: read
- severity: medium
- fix: packages/theme/src/model/axes.ts
- size: function
- cause: variant allocation compares axis names before HTML case folding
- confidence: sure

## An escaped Windows line break drops a valid quoted CSS token
- where: packages/theme/src/apply/applyTheme.ts:24 (declarable)
- scenario: Import a theme whose string-valued content token has a CSS quoted string with a backslash followed by CRLF, the line continuation produced when a multiline CSS string is saved with Windows line endings. CSS normalizes CRLF to a single LF and consumes it as part of the escape. The validator skips only the CR, treats the LF as an unescaped newline, and drops the token.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: CSS validation scans unnormalized line endings
- confidence: sure

## A rejected scrollbar token still activates the runtime scrollbar rules
- where: packages/theme/src/apply/applyTheme.ts:89 (themeRule)
- scenario: Apply a standalone theme that sets only scrollbar-width to "thin;" after pasting a CSS value with its trailing semicolon. The declaration validator drops that value, but scrollbar detection still sees the original token name. The extra runtime rule sets scrollbar-width to auto where the variable is absent and can override an earlier universal scrollbar-width rule throughout the subtree, even though the theme contributed no scrollbar declaration.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: scrollbar detection runs on tokens before declaration filtering
- confidence: sure

## A scrollbar width token overrides an unrelated inherited scrollbar color
- where: packages/theme/src/apply/scrollbars.ts:23 (themedScrollbarRules), :32 (scrollbarRules)
- scenario: A standalone theme supplies only scrollbar-width: thin for a pane and an outer application element styles scrollbar-color directly with red and blue. Applying the theme also declares scrollbar-color: var(--wzl-scrollbar-color, auto) on the pane. With no color token in scope, the pane and its descendants lose the inherited application color. The generated CSS similarly emits both properties when the only baked scrollbar token is width.
- evidence: read
- severity: medium
- fix: packages/theme/src/apply/applyTheme.ts, packages/theme/src/apply/themeSheet.ts, packages/theme/src/engine/emit/css.ts
- size: design
- cause: one shared flag controls two independent properties
- confidence: sure

## A shadow root moved from an inert document can retain stale fallback rules
- where: packages/theme/src/apply/themeSheet.ts:87 (write)
- scenario: Prepare a themed shadow subtree in a document from document.implementation.createHTMLDocument, where there is no defaultView. The runtime uses a style element. Adopt the host into the visible document and reapply a changed theme. The runtime starts writing an adopted stylesheet and leaves the original style element in the shadow root. A descendant explicitly stamped with the original theme's attributes still gets the stale values after the last hold for those values is released.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: switching stylesheet backends leaves the previous backend active
- confidence: sure

## The theme sheet reset can be undone by releasing an outstanding application
- where: packages/theme/src/apply/themeSheet.ts:169 (holdRule)
- scenario: Apply a theme to two elements, call __resetThemeSheet, then run the first element's cleanup. Its release still owns the old RootSheet and writes it back, recreating a sheet with the second element's old rule after reset. A subsequent reset can no longer find that sheet in the root registry.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: retained release closures write without checking sheet ownership
- confidence: sure

## Switching to a store with an explicit default can leave the previous unsaved mode active
- where: packages/theme/src/apply/useColorMode.ts:55 (useColorModePreference)
- scenario: A storage adapter initially has no value for the key and refuses a write of dark, so the UI shows dark in memory. Switch to an adapter that explicitly stores auto, the default preference. The old missing item and the new saved auto both read as auto, so the hook keeps showing dark. The documented store-switch rule calls for taking the new preference when what the new store holds differs from what the old one held.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: storage comparison conflates missing values with explicit defaults
- confidence: sure

## Changing a typography axis on its own leaves the inherited document font in use
- where: packages/theme/src/fonts.css:16 (subtree font rule)
- scenario: Generate a theme whose mode or density axis changes font-ui or font-weight-normal, and include fonts.css. In a themed section, select a different axis value on an inner element using the README's axis-only attribute pattern. The emitted token changes on that element, but the font declaration matches only the outer data-wzl-theme element. Ordinary text in the inner element inherits the computed outer font instead of using the selected token.
- evidence: read
- severity: medium
- fix: packages/theme/src/engine/emit/css.ts
- size: design
- cause: font declarations miss elements that change typography through an axis
- confidence: sure

## Files read

packages/theme/src/apply/applyTheme.ts
packages/theme/src/apply/colorMode.ts
packages/theme/src/apply/scrollbars.ts
packages/theme/src/apply/themeSheet.ts
packages/theme/src/apply/useColorMode.ts
packages/theme/src/apply/warnOnce.ts
packages/theme/src/capText.module.css
packages/theme/src/engine.ts
packages/theme/src/faces.css
packages/theme/src/fonts.css
<!-- done: 8 findings, files read: 10 -->
