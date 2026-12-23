## A shortcut separator can wrap onto a line by itself
- where: packages/ui/src/components/Keycaps/Keycaps.tsx:66 (KeySequence)
- scenario: Render Ctrl + Z in a narrow help panel with room for Ctrl and + on the first line but insufficient room for Z. The separator is its own flex item, so it stays at the end of the first line. At a narrower width it can occupy an entire line by itself. The separator belongs with the chip it precedes.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/Keycaps.module.css
- size: function
- cause: Independent flex items for separator and key
- confidence: sure

## The Control key's DOM name bypasses chord modifier alias deduplication
- where: packages/ui/src/components/Keycaps/keyLegendsFromChord.ts:30 (keyLegendsFromChord)
- scenario: On Windows, pass `Mod+Control+Z`, using the documented DOM key naming convention for Control. The logical Mod produces Ctrl, then Control goes through the ordinary-key path and keyLegendFromKey produces another Ctrl. The two names refer to the same physical modifier and should produce one chip, as `Mod+Ctrl+Z` does.
- evidence: read
- severity: low
- size: function
- cause: Modifier aliases are deduplicated before DOM modifier names are resolved
- confidence: sure

## Bank fitting measures unavailable icons instead of the text it renders
- where: packages/ui/src/components/Keycaps/legendMeasure.ts:75 (fitForm)
- scenario: Render a KeyDiagram without an icon table, as supported by KeyCap. Its arrow keys render text, but the bank measures every arrow as a square at 1.25 times the type size. In a small diagram where the character fits but that square does not, the entire arrow bank shrinks unnecessarily. A font with a wider arrow than the assumed square can give the opposite error.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/Keycap.tsx, packages/ui/src/components/Keycaps/useLegendFit.ts
- size: function
- cause: The fitting path checks the icon mapping without checking glyph availability
- confidence: sure

## Inline fontSize defeats the bank's fitted scale
- where: packages/ui/src/components/Keycaps/Keycap.tsx:88 (KeyCap)
- scenario: Put a KeyCap with `label="Home"` and `style={{ width: 40, fontSize: 20 }}` in a KeyBank. The bank measures the 20px legend and publishes a reduced scale, but the inline fontSize overrides the stylesheet's scaled font size, so the text still overflows. On remeasurement, readRoom also divides an unscaled computed size by the published scale.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/Keycaps.module.css
- size: function
- cause: Inline fontSize overrides the CSS property that applies fitting
- confidence: sure

## Fixed keys with no content width are left out of fitting altogether
- where: packages/ui/src/components/Keycaps/legendMeasure.ts:50 (readRoom)
- scenario: A KeyBank member with `label="Home"` and an explicitly narrow width can have a visible border and padding but zero content width. It contributes no fit and prints at full size in a bank with no other constrained members. It should reach the configured shrink floor before overflowing, just as it does when the same width leaves a pixel for text.
- evidence: read
- severity: low
- size: line
- cause: A visible key with exhausted content room is treated like an unmeasurable key
- confidence: sure

## A scoped key tracker can miss focus leaving its target
- where: packages/ui/src/components/Keycaps/useHeldKeys.ts:52 (useHeldKeys)
- scenario: Track a panel containing an input. Hold a key, move focus outside the panel without blurring the window, and release it there. If the input stops native focusout propagation, the panel never clears and never sees that keyup. Its diagram keeps the key lit until a later clear, even though key events are captured expressly to handle stopped propagation.
- evidence: read
- severity: low
- size: line
- cause: Focusout is listened for in the bubble phase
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
