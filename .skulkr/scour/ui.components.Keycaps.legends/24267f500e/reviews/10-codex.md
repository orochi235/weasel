## Inline font sizes bypass fitting and decouple icons from text
- where: packages/ui/src/components/Keycaps/Keycaps.module.css:111 (.key)
- scenario: A fixed KeyCap in a KeyBank uses style={{ width: 24, fontSize: 18 }} for a long legend. Its inline fontSize wins over the scaled CSS declaration. The bank lowers its shared scale, but the key's text stays at 18px and can still overflow. When measured again at a reduced bank scale, readRoom also divides that unchanged 18px by the scale, further overstating the size to fit. Icon dimensions follow the CSS variable and can shrink independently.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/Keycap.tsx, packages/ui/src/components/Keycaps/legendMeasure.ts
- size: function
- cause: inline font size bypasses the effective legend-size variable
- confidence: sure

## A key starting with a plus loses its plus in a formatted shortcut
- where: packages/ui/src/components/Keycaps/keyLegendsFromFormatted.ts:11 (keyLegendsFromFormatted)
- scenario: A shortcut uses the common zoom-in key + with Ctrl on Windows. The formatter emits Ctrl++, which works, but a shortcut using a plus with a combining mark, as a custom keyboard layout can emit, produces Ctrl++ followed by the mark. Both pluses are consumed as separators, leaving an empty chip and the detached mark instead of preserving the key.
- evidence: read
- severity: low
- size: function
- cause: unconditional splitting on every plus followed by another character
- confidence: sure

## A fallback text legend is fitted as an SVG even when the SVG cannot draw
- where: packages/ui/src/components/Keycaps/legendMeasure.ts:75 (fitForm)
- scenario: A consumer renders a tight fixed Command key and a letter key in a KeyBank without an icon registry. KeyCap renders the Command character, but fitForm uses the square icon's 1.25em dimensions. When the character fits the available room and the icon box would not, both keys shrink unnecessarily. A font whose fallback glyph is wider than the icon box can instead overflow at the selected scale.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/Keycap.tsx, packages/ui/src/components/Keycaps/useLegendFit.ts
- size: function
- cause: fit selects the rendering mode from the icon table without checking icon availability
- confidence: sure

## A descendant can leave a key stuck by stopping focusout propagation
- where: packages/ui/src/components/Keycaps/useHeldKeys.ts:52 (useHeldKeys)
- scenario: An editor tracks a container with useHeldKeys, and an input inside it stops focusout propagation. Press Tab from that input to move to a control outside the container in the same window. Capturing keydown records Tab, the bubbling focusout listener misses the departure, and the keyup occurs outside the container. Tab stays highlighted after release.
- evidence: read
- severity: medium
- size: line
- cause: focusout is observed in the bubble phase
- confidence: sure

## Control written as a DOM key bypasses chord modifier normalization
- where: packages/ui/src/components/Keycaps/keyLegendsFromChord.ts:34 (keyLegendsFromChord)
- scenario: On Windows, keyLegendsFromChord('Control+Shift+Z') classifies Control as a regular part, then keyLegendFromKey turns it into a Ctrl modifier chip after Shift. The resulting order is Shift, Ctrl, Z despite the helper's modifier ordering. With 'Mod+Control+Z' it emits two Ctrl chips for a single physical key.
- evidence: read
- severity: low
- size: function
- cause: modifier collection and raw key formatting recognize different modifier spellings
- confidence: sure

## Two-line legends can soft-wrap beyond the lines the fitter measured
- where: packages/ui/src/components/Keycaps/Keycaps.module.css:122 (.key[data-wrapped])
- scenario: A fixed narrow key has a consumer spelling such as 'Page Up\nNext'. When the width floor leaves 'Page Up' too wide, the measurement selects a size based on two lines, while pre-line can break 'Page Up' into two lines by itself. The third line can extend beyond the chip vertically. The chosen spelling's explicit lines should be preserved at the fitted scale.
- evidence: read
- severity: low
- size: line
- cause: wrapped key CSS permits additional soft line breaks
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
packages/ui/src/components/Keycaps/useHeldKeys.ts
packages/ui/src/components/Keycaps/useLegendFit.ts
packages/ui/src/components/Keycaps/variantIcons.ts
<!-- done: 6 findings, files read: 20 -->
