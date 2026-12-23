## Right-to-left prose reverses the displayed shortcut sequence
- where: packages/ui/src/components/Keycaps/Keycaps.module.css:23 (.keys)
- scenario: Render Ctrl+Z or Loupe ▸ 2 in Arabic or Hebrew prose with inherited RTL direction → the flex row puts the first chip or leader on the right and reverses the intended keyboard notation, while DOM reading order and the leader glyph still follow the original sequence.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: flex main axis inherits paragraph direction
- confidence: sure

## A fixed width below the horizontal padding cannot be honored
- where: packages/ui/src/components/Keycaps/Keycaps.module.css:168 (.key[data-sized])
- scenario: Render a compact 16px Tab cap using the documented width override → eliminating min-width leaves 8px of padding on each side plus two 1px borders. The border box cannot shrink to 16px and the bank has no content width to fit against.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: width override retains a larger padding floor
- confidence: sure

## The chord helper draws Control twice when both common names occur
- where: packages/ui/src/components/Keycaps/keyLegendsFromChord.ts:34 (keyLegendsFromChord)
- scenario: On Windows, render Mod+Control+Z → Mod maps to Ctrl, and Control passes through the non-modifier part list before keyLegendFromKey maps it to another Ctrl. Ctrl is held once, as it is for Mod+Ctrl+Z.
- evidence: read
- severity: low
- fix:
- size: function
- cause: raw key modifier aliases bypass canonical deduplication
- confidence: sure

## Bank fitting measures an SVG even when the cap renders fallback text
- where: packages/ui/src/components/Keycaps/legendMeasure.ts:75 (fitForm)
- scenario: Render an arrow in a fixed key inside a bank without an icon table, using the supported custom font prop → KeyCap renders the arrow character in that font, but fitting uses the standard square SVG size. A narrow rendered arrow can shrink all its neighbors even though the actual text fits at full size. Changing icon-table availability also does not request a new measurement.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/Keycap.tsx, packages/ui/src/components/Keycaps/useLegendFit.ts
- size: design
- cause: measuring from the static icon map instead of the active icon table
- confidence: sure

## Inline font size bypasses the bank's fitted scale
- where: packages/ui/src/components/Keycaps/Keycap.tsx:88 (KeyCap)
- scenario: Set style={{width: 36, fontSize: 20}} on a fixed banked PgUp cap → the bank computes a smaller scale, but the text still renders at 20px because inline fontSize beats the stylesheet. It can overflow while shrinking neighboring chips. On subsequent measurements readRoom also divides the unchanged 20px by the bank's scale, as though scaling had taken effect.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/Keycaps.module.css, packages/ui/src/components/Keycaps/legendMeasure.ts
- size: function
- cause: measurement and rendering disagree about which CSS property controls text size
- confidence: sure

## Letter-spacing fitting overcounts decomposed accents
- where: packages/ui/src/components/Keycaps/legendMeasure.ts:81 (fitForm)
- scenario: Use a French custom legend with a decomposed e plus combining acute and positive letterSpacing → the glyph's base and accent form one typographic character unit, but the fitter adds tracking twice. A narrow fixed key can trigger a smaller scale for its bank solely because the same accent was encoded in decomposed form.
- evidence: read
- severity: low
- fix:
- size: line
- cause: counting code points for CSS letter spacing
- confidence: sure

## Releasing Command clears non-modifier keys that remain physically held
- where: packages/ui/src/components/Keycaps/useHeldKeys.ts:38 (useHeldKeys)
- scenario: On macOS, hold a letter, press Command, then release Command while still holding the letter → the diagram turns off the letter cap immediately even though its keyup has not happened. The blanket recovery for suppressed keyup events removes held keys as well.
- evidence: read
- severity: low
- fix:
- size: design
- cause: Command recovery clears every tracked non-modifier without distinguishing observed press history
- confidence: sure

## A stopped focusout leaves held keys stuck on an element target
- where: packages/ui/src/components/Keycaps/useHeldKeys.ts:52 (useHeldKeys)
- scenario: Track keys on an editor container whose child stops native focusout propagation. Hold Shift in the child, move focus outside the container in the same window, and release Shift → the container misses the bubble-phase focusout and the outside keyup, so the diagram keeps Shift highlighted.
- evidence: read
- severity: low
- fix:
- size: line
- cause: focusout cleanup uses the bubble phase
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

<!-- done: 8 findings, files read: 20 -->
