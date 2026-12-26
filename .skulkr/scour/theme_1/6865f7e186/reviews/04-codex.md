## Themes whose axis names differ only by case can restyle each other
- where: packages/theme/src/apply/themeSheet.ts:147 (holdRule)
- scenario: Apply two valid themes named "editor" to sibling HTML elements. Give one a "density" axis and the other a "Density" axis, both selecting "compact", with different token bodies. HTML lowercases both attribute names, so both rules match both elements. Variant allocation compares case-sensitive keys, gives both rules variant 0, and the later rule styles both siblings. Each sibling should keep its own theme.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overlap keys use case-sensitive attribute names in HTML
- confidence: sure

## An unquoted data URL loses its token at runtime
- where: packages/theme/src/apply/applyTheme.ts:19 (declarable)
- scenario: Define a custom background-image token with `url(data:image/png;base64,iVBORw0KGgo=)` using a complete PNG payload, and use it in a component's CSS. The semicolon in the URL is part of CSS's URL token and cannot end the declaration, but applyTheme drops the entire value. The component should receive the same usable URL as when the argument is quoted.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: value validation treats unquoted URL contents as declaration syntax
- confidence: sure

## A color-only theme can reset an application's scrollbar width
- where: packages/theme/src/apply/scrollbars.ts:23 (themedScrollbarRules)
- scenario: A document sets `* { scrollbar-width: thin }` and applies a standalone theme that defines only `scrollbar-color` to a panel. The runtime sheet comes after the document's author stylesheet and emits an equally specific width rule for the panel and its descendants. With no width token, the rule sets them to `auto`. Setting the panel's scrollbar colors should leave its existing widths in effect.
- evidence: read
- severity: medium
- fix: packages/theme/src/apply/applyTheme.ts, packages/theme/src/apply/themeSheet.ts, packages/theme/src/engine/emit/css.ts
- size: design
- cause: one flag enables both scrollbar properties
- confidence: sure

## Switching a shadow root to a constructable sheet leaves its old CSS active
- where: packages/theme/src/apply/themeSheet.ts:87 (write)
- scenario: Theme a panel inside a shadow root built in an offscreen document from `document.implementation.createHTMLDocument()`. The document has no window, so this creates a style element. Move the host into the live document and reapply with a changed theme, triggering a write through the constructable sheet path. Release that application and apply a same-name theme that omits an old token. The original style element still matches variant 0 and supplies the removed token. Released rules should be gone.
- evidence: read
- severity: low
- fix:
- size: line
- cause: constructable sheet path leaves the fallback style element in the root
- confidence: sure

## A deferred color-mode change can erase the current slot's unremembered choice
- where: packages/theme/src/apply/useColorMode.ts:86 (useColorModePreference)
- scenario: An app defers a preference update while a confirmation dialog is open for document A. The user switches to document B under the same mounted hook, chooses dark, and the storage adapter refuses the write, so dark is kept in memory. When A's deferred setter runs, it replaces the hook state with A's key, provoking a reread of B's empty slot and resetting B to its default. An update issued for A should leave B's choice intact.
- evidence: read
- severity: low
- fix:
- size: function
- cause: a callback for an old storage key replaces current preference state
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

<!-- done: 5 findings, files read: 10 -->
