## The chord parser merges a Space key with the key that follows it
- where: packages/ui/src/components/Keycaps/keyLegendsFromChord.ts:16 (chordParts)
- scenario: `keyLegendsFromChord('Ctrl+ +A')` emits Ctrl and a single `+A` chip. The documented DOM spelling of Space should produce the same three chips as `Ctrl+Space+A`.
- evidence: read
- severity: low
- fix:
- size: function
- cause: a separator after a whitespace-only key is treated as literal plus
- confidence: sure

## A Control label override disappears when the chord also names Mod
- where: packages/ui/src/components/Keycaps/keyLegendsFromChord.ts:44 (keyLegendsFromChord)
- scenario: On Windows, `keyLegendsFromChord('Mod+Control+Z', { platform: 'windows', labels: { Control: 'Strg' } })` displays Ctrl even though the same call with `Control+Z` displays Strg. Deduplicating the physical key drops the explicit label supplied for it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: deduplication drops the physical key's override
- confidence: sure

## A portaled key shrinks its bank but keeps its own full-size legend
- where: packages/ui/src/components/Keycaps/useLegendFit.ts:66 (useLegendFit)
- scenario: Portal one fixed-width key from a bank into a popout document or a separate overlay container. The key still registers with the bank through React context and contributes its measurement, but its single-line legend has no inline scale. It cannot inherit the bank's CSS custom property across the portal, so it can overflow while shrinking the legends on the bank's DOM branch.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/FitLabel/fitScale.ts
- size: design
- cause: membership follows React context but shared scale follows DOM ancestry
- confidence: sure

## The fitter measures condensed and expanded fonts at their default width
- where: packages/ui/src/components/Keycaps/legendMeasure.ts:71 (readRoom)
- scenario: Use a font with a width axis on a fixed `Home` key and set `style.fontStretch` to `expanded`. The browser draws the expanded face, but the canvas measures the default width. A legend near the width limit can overflow or skip a needed short spelling. A condensed face can instead shrink the bank unnecessarily.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/Keycap.tsx
- size: function
- cause: fit font omits the computed font stretch
- confidence: sure

## CSS absolute font-size keywords change meaning on sites with a custom root size
- where: packages/ui/src/components/Keycaps/scalableFontSize.ts:5 (scalableFontSize)
- scenario: On a page with `html { font-size: 20px }` and a browser default of 16px, give a cap `style={{ fontSize: 'medium' }}`. Its unscaled size is 20px because the keyword becomes `1rem`. A native `font-size: medium` still resolves to the browser's 16px default. The same substitution affects the bank's fit calculations.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/Keycap.tsx
- size: design
- cause: browser font-size keyword table approximated with root-relative lengths
- confidence: sure

## An indirect font-size keyword invalidates the keycap's size declaration
- where: packages/ui/src/components/Keycaps/Keycap.tsx:89 (KeyCap)
- scenario: Use `style={{ fontSize: 'var(--shortcut-size, smaller)' }}` to let a theme supply a size with a relative keyword as fallback. When the theme omits the token, the stylesheet puts `smaller` inside a multiplication. The declaration becomes invalid and the key inherits its parent's size, losing both the requested relative size and its bank's scale.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/scalableFontSize.ts, packages/ui/src/components/Keycaps/Keycaps.module.css
- size: design
- cause: CSS variables can resolve to keywords after literal keyword conversion
- confidence: sure

## Files read

packages/ui/src/components/Keycaps/Keycap.tsx
packages/ui/src/components/Keycaps/Keycaps.module.css
packages/ui/src/components/Keycaps/Keycaps.stories.module.css
packages/ui/src/components/Keycaps/Keycaps.tsx
packages/ui/src/components/Keycaps/ShortcutKeys.stories.tsx
packages/ui/src/components/Keycaps/ShortcutKeys.tsx
packages/ui/src/components/Keycaps/index.ts
packages/ui/src/components/Keycaps/keyBankContext.ts
packages/ui/src/components/Keycaps/keyGlyph.ts
packages/ui/src/components/Keycaps/keyLegendsFromChord.ts
packages/ui/src/components/Keycaps/keyLegendsFromFormatted.ts
packages/ui/src/components/Keycaps/keyboardLayout.ts
packages/ui/src/components/Keycaps/keycapFonts.story.ts
packages/ui/src/components/Keycaps/keycapLegends.story.ts
packages/ui/src/components/Keycaps/legendFit.ts
packages/ui/src/components/Keycaps/legendIcons.ts
packages/ui/src/components/Keycaps/legendMeasure.ts
packages/ui/src/components/Keycaps/scalableFontSize.ts
packages/ui/src/components/Keycaps/useHeldKeys.ts
packages/ui/src/components/Keycaps/useLegendFit.ts
packages/ui/src/components/Keycaps/variantIcons.ts

<!-- done: 6 findings, files read: 21 -->
