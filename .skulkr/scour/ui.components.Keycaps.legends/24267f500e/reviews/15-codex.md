## A formatted modifier symbol with a variation selector becomes two keys
- where: packages/ui/src/components/Keycaps/keyLegendsFromFormatted.ts:32 (keyLegendsFromFormatted)
- scenario: On macOS `formatShortcut({ key: '⇧\uFE0E', mod: true })` produces `⌘⇧︎`, which displays as Command, Shift, and a separate invisible variation selector chip. The Shift-shaped grapheme should stay on one key.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/keyLegendsFromFormatted.ts
- size: function
- cause: glyph prefix scanned by code point
- confidence: sure

## Chord deduplication drops the physical Control key's custom label
- where: packages/ui/src/components/Keycaps/keyLegendsFromChord.ts:44 (keyLegendsFromChord)
- scenario: On Windows `keyLegendsFromChord('Mod+Control+Z', { platform: 'windows', labels: { Control: 'Strg' } })` displays Ctrl and Z. The same physical chord written `Control+Z` displays Strg and Z. The explicit physical-key spelling and its override disappear when Mod aliases it.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/keyLegendsFromChord.ts
- size: function
- cause: alias deduplication discards override source
- confidence: sure

## Removing a focused child can leave its key lit indefinitely
- where: packages/ui/src/components/Keycaps/useHeldKeys.ts:50 (useHeldKeys)
- scenario: Track a persistent editor element, hold a key in its focused input, and remove the input while the key is held, for example when an inline editor closes. In Chromium removal need not dispatch focusout. The ensuing keyup goes to the body, outside the tracked element, while the window stays focused. The diagram keeps showing the key as held.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/useHeldKeys.ts
- size: function
- cause: key release observed only inside target
- confidence: likely

## The fitter measures lowercase text when CSS renders uppercase
- where: packages/ui/src/components/Keycaps/legendMeasure.ts:84 (fitForms)
- scenario: A fixed-width KeyCap labeled `home` inherits the common `text-transform: uppercase` style of its container. The fitter measures lowercase `home` but the cap draws uppercase `HOME`. At widths between those two measurements, the bank keeps a spelling or scale that overflows the cap. The type probe inherits the transform, but its width only triggers a new measurement of the same lowercase string.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/legendMeasure.ts, packages/ui/src/components/Keycaps/Keycap.tsx
- size: design
- cause: measurement ignores text transformation
- confidence: sure

## A cap added to a shrunken bank can pick the wrong spelling for em spacing
- where: packages/ui/src/components/Keycaps/legendMeasure.ts:37 (readTracking)
- scenario: With an existing cap holding the bank at 0.6, mount a fixed `Control` cap with `letterSpacing: '0.3em'`. Choose its width between the full-size glyphs plus the spacing at 0.6 and those same glyphs plus the full-size spacing, with room for `Ctrl` at full size. The new member treats the 0.6 spacing as fixed and chooses `Control` as a full-size fit. Its true full-size measurement would choose `Ctrl`. The other cap keeps the bank at 0.6, so further reads at that scale cannot detect the relative spacing.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/legendMeasure.ts, packages/ui/src/components/Keycaps/Keycaps.module.css
- size: design
- cause: spacing units inferred from past scale changes
- confidence: sure

## An explicit medium font size follows the site's root scale instead of the browser default
- where: packages/ui/src/components/Keycaps/scalableFontSize.ts:5 (scalableFontSize)
- scenario: A site sets its root to `font-size: 62.5%` and renders a KeyCap with `style={{ fontSize: 'medium' }}`. Even outside a bank, the key prints at 10px with a 16px browser default because the explicit size becomes 1rem. CSS medium still means the browser's 16px default on that site. The `initial` keyword has the same problem.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/scalableFontSize.ts, packages/ui/src/components/Keycaps/Keycap.tsx
- size: design
- cause: absolute font-size keywords mapped to root-relative lengths
- confidence: sure

## Two-line inline keycaps align by their first line instead of their bottom edge
- where: packages/ui/src/components/Keycaps/Keycaps.module.css:133 (.key[data-wrapped])
- scenario: An inline KeySequence contains `K` and a literal two-line `Pg\nUp` legend. The sequence applies flex baseline alignment, and the wrapped chip exposes its first text line as its baseline. The rule's `vertical-align: bottom` has no effect on this flex item, so the wrapped chip sits lower and can enlarge the surrounding line.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/Keycaps.module.css
- size: line
- cause: vertical-align cannot override flex alignment
- confidence: likely

## Optional shortcut keys are announced like required keys
- where: packages/ui/src/components/Keycaps/Keycap.tsx:93 (KeyCap)
- scenario: Render a ShortcutKeys with `shortcut={{ key: 'z', mod: true, shift: 'optional' }}`. Sighted readers get a dotted Shift cap, while a screen reader gets the same Shift name as in `shift: true`. A reader relying on the accessible output cannot tell whether Shift is required.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/Keycap.tsx
- size: function
- cause: optional state only reflected in styling
- confidence: sure

## A space key parses correctly at the end of a chord but disappears in the middle
- where: packages/ui/src/components/Keycaps/keyLegendsFromChord.ts:17 (chordParts)
- scenario: `keyLegendsFromChord('Ctrl+ ', { platform: 'windows' })` draws Ctrl and Space. Append `+Z` using the same documented key spelling and separator and it draws Ctrl and a single `+Z` cap. The whitespace-only part should still be Space, followed by Z.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/keyLegendsFromChord.ts
- size: function
- cause: delimiter test treats a space-key part as empty
- confidence: sure

## Story platform changes can retain the previous platform's spoken name
- where: packages/ui/src/components/Keycaps/keycapLegends.story.ts:24 (relabelKeys)
- scenario: Set the KeySequence story's object control to a Windows symbol legend for Enter, `[{ label: '↵', name: 'Enter' }]`, and switch to macOS. The relabeler produces the Mac return glyph with no name override, but the spread keeps `name: 'Enter'` from the Windows input. The cap should use its existing default spoken name, Return.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/keycapLegends.story.ts
- size: function
- cause: absent replacement name preserves stale metadata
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

<!-- done: 10 findings, files read: 21 -->
