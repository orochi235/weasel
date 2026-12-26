## Same-name themes can overwrite each other when their axis names differ in case
- where: packages/theme/src/apply/themeSheet.ts:143 (holdRule)
- scenario: Define two standalone themes named "preview", one with axis "Density" and one with "density", both defaulting to "compact", and give them different foreground colors. Apply them to separate HTML elements in the same document. Each theme passes axis validation individually. The two pair sets are treated as disjoint and both rules get variant zero, but HTML lowercases the stamped attribute names and matches both selectors on both elements. The later rule supplies both foreground colors instead of each element keeping its own.
- evidence: read
- severity: medium
- fix: packages/theme/src/apply/themeSheet.ts
- size: function
- cause: variant overlap uses case-sensitive attribute keys
- confidence: sure

## Runtime themes drop valid unquoted data URLs
- where: packages/theme/src/apply/applyTheme.ts:31 (declarable)
- scenario: Extend the documented backdrop pin example in packages/theme/src/model/resolveTheme.test.ts with a small inline image, such as `backdrop: 'url(data:image/gif;base64,R0lGODlhAQABAAAAACw=)'`. CSS consumes the semicolon as part of the unquoted URL token. resolveTheme returns the URL, but applyTheme rejects the whole declaration as if the semicolon could end it, so a background using the token loses its image.
- evidence: read
- severity: medium
- fix: packages/theme/src/apply/applyTheme.ts
- size: function
- cause: declaration scanning treats characters inside a URL token as declaration punctuation
- confidence: sure

## Omitted scrollbar declarations can still change scrollbar styling
- where: packages/theme/src/apply/applyTheme.ts:89 (themeRule)
- scenario: In a shadow root, apply a standalone theme with a mistyped `scrollbar-width: 'thin;'` pin. The invalid declaration is dropped, but its name still triggers runtime scrollbar rules. If the shadow root's stylesheet sets `* { scrollbar-width: none; }`, the adopted zero-specificity rule comes later and changes the themed scrollbar to auto when no width token is inherited. Dropping the pin from the theme leaves the author's hidden scrollbars intact.
- evidence: read
- severity: low
- fix: packages/theme/src/apply/applyTheme.ts
- size: function
- cause: scrollbar rules are enabled from unresolved declaration eligibility
- confidence: sure

## A callback from the previous storage key can erase the current unremembered choice
- where: packages/theme/src/apply/useColorMode.ts:97 (useColorModePreference)
- scenario: A consumer of the documented dynamic storageKey option starts an async settings action under key A and captures its setter. The UI switches to key B, where storage refuses writes, and the user picks light. The async completion calls A's setter and overwrites the state with key A. The next render reloads B from storage and loses light. Completion of A's action should leave B's in-memory selection intact.
- evidence: read
- severity: medium
- fix: packages/theme/src/apply/useColorMode.ts
- size: function
- cause: a captured setter unconditionally replaces the current key's state
- confidence: sure

## Releasing a pre-reset application can reinstall the retired stylesheet
- where: packages/theme/src/apply/themeSheet.ts:173 (holdRule)
- scenario: Apply a theme to a pane and call the public test seam __resetThemeSheet while its release callback is still live. Apply a fresh theme under the same selector to a different pane, then release the old pane. The old release rewrites its retired RootSheet and appends another stylesheet. If another pre-reset pane still held a rule under that selector, the retired rule comes back after the fresh sheet and can override the fresh pane's tokens. A reset should invalidate the old sheet's releases.
- evidence: read
- severity: low
- fix: packages/theme/src/apply/themeSheet.ts
- size: line
- cause: release writes to a RootSheet after reset unregisters it
- confidence: sure

## Axis-only theme changes do not update inherited document typography
- where: packages/theme/src/fonts.css:16 (subtree font rule)
- scenario: Compile an acme theme whose dark mode uses Oswald and whose light mode uses Inter for font-ui. With fonts.css imported, use the README's nested markup with a dark acme section and an aside that stamps only data-wzl-mode="light". The aside's font-ui token becomes Inter, but its plain text still inherits the section's computed Oswald font-family. The same mismatch occurs for a mode-dependent font-weight-normal.
- evidence: read
- severity: medium
- fix: packages/theme/src/fonts.css, packages/theme/src/engine/emit/css.ts
- size: design
- cause: font properties are only resolved at document and theme roots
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

<!-- done: 6 findings, files read: 10 -->
