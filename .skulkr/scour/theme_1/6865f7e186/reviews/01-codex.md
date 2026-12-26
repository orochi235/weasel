## Same-name themes can overwrite each other when their axis names differ only by case
- where: packages/theme/src/apply/themeSheet.ts:143 (holdRule)
- scenario: Apply two themes named "app" to separate HTML divs, one declaring only a "Mode" axis and the other only "mode", both choosing "dark" and setting different accent colors. Each definition passes validation on its own. HTML matches both selectors on both elements, and the later rule supplies both accents. Each div should keep its own definition.
- evidence: read
- severity: medium
- fix: packages/theme/src/model/axes.ts
- size: function
- cause: overlap keys preserve case in HTML attribute names
- confidence: sure

## Releasing an application after a sheet reset reinstalls old rules
- where: packages/theme/src/apply/themeSheet.ts:173 (holdRule release)
- scenario: Apply two themes to separate elements, call the exported test reset with both elements still mounted, then run one element's cleanup. Cleanup writes the old sheet containing the other theme back into the root. The remaining element is themed again even though no fresh application occurred.
- evidence: read
- severity: low
- size: function
- cause: release retains a writable sheet across reset
- confidence: sure

## An axis-only child loses the runtime custom theme's selected values
- where: packages/theme/src/apply/applyTheme.ts:143 (applyTheme)
- scenario: With tokens.css loaded, use the README's runtime acme theme with a light-mode surface pin. Apply acme in dark mode to a section, then give an inner aside only data-wzl-mode="light" as the README shows. The runtime rule matches only the section, so the aside misses acme's light surface and the built-in light-mode block can supply its own. The documented axis override should keep acme and switch its surface to the light pin.
- evidence: read
- severity: medium
- fix: packages/theme/src/apply/themeSheet.ts, packages/theme/README.md
- size: design
- cause: runtime rule requires every selected attribute on one element
- confidence: sure

## Setting only scrollbar width can reset inherited scrollbar colors
- where: packages/theme/src/apply/scrollbars.ts:23 (themedScrollbarRules)
- scenario: Give a shadow host scrollbar-color: red blue and apply an extends:null theme that pins only scrollbar-width to a div inside the shadow. The div would inherit red blue, but the generated rule sets scrollbar-color to auto because there is no color token. Pinning width should leave the inherited colors in effect.
- evidence: read
- severity: medium
- fix: packages/theme/src/apply/applyTheme.ts, packages/theme/src/apply/themeSheet.ts
- size: design
- cause: a single flag enables both scrollbar declarations
- confidence: sure

## A store swap can ignore a saved choice equal to the old fallback
- where: packages/theme/src/apply/useColorMode.ts:79 (useColorModePreference)
- scenario: Start with defaultPreference "auto" and a store with an empty slot that refuses writes. Choose "dark", then swap to a working store explicitly holding "auto" under the same key. The hook stays dark because it recorded the missing old value as "auto". The new store contains a different saved value from the old one and should restore Auto under the documented store-swap rule.
- evidence: read
- severity: low
- size: function
- cause: lastRead conflates a missing value with a saved default
- confidence: sure

## Valid CSS comments make runtime application drop an entire token
- where: packages/theme/src/apply/applyTheme.ts:30 (declarable)
- scenario: Set the font-ui preference to Oswald, /* fallback */ sans-serif using the documented CSS-text preference. The runtime theme drops the font declaration even though the closed comment is valid between CSS tokens and does not end the declaration. The font stack should apply as authored.
- evidence: read
- severity: low
- size: function
- cause: scanner rejects closed CSS comments
- confidence: sure

## Development warnings retain every distinct rejected preference value
- where: packages/theme/src/apply/warnOnce.ts:3 (warnThemeOnce)
- scenario: In a long-lived development theme editor, reapply a theme as the user edits the documented CSS-text font preference. Every distinct unfinished font stack with an open quote becomes a permanent module-level key, even after its theme is released. Repeated editing grows the warning cache without bound.
- evidence: read
- severity: low
- fix: packages/theme/src/apply/applyTheme.ts
- size: design
- cause: permanent cache keyed by full rejected values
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

<!-- done: 7 findings, files read: 10 -->
