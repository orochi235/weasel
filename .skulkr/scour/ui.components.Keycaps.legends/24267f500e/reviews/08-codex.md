## Legend fitting sizes unregistered icons as though they were rendered
- where: packages/ui/src/components/Keycaps/legendMeasure.ts:75 (fitForm)
- scenario: Mount a fixed Shift key in a KeyBank without the UI icon registry. The key displays the font's ⇧, but its fit contribution comes from a 1.25-em square. A compact key can shrink the whole bank even when its text glyph fits at full size.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/Keycap.tsx, packages/ui/src/components/Keycaps/useLegendFit.ts
- size: design
- cause: fit uses icon table membership independently of icon availability
- confidence: sure

## A stopped focusout leaves keys held on an element target
- where: packages/ui/src/components/Keycaps/useHeldKeys.ts:52 (useHeldKeys)
- scenario: Hold a key in an input whose focusout handler stops propagation, then focus a control outside the tracked container in the same window and release there. The container captures the keydown but misses both focusout and keyup, so the key stays highlighted.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: focusout listener runs only in the bubble phase
- confidence: sure

## The platform story gives Windows Enter the accessible name Return
- where: packages/ui/src/components/Keycaps/keycapLegends.story.ts:17 (relabel)
- scenario: Set the KeySequence Gallery to Windows and symbol legends and read the Cmd+Enter example with a screen reader. The relabeler converts ↵ through keyLegendFromKey but keeps only its label, discarding the Windows name Enter. KeyCap then uses its Mac-default name Return for the same symbol.
- evidence: read
- severity: low
- fix:
- size: function
- cause: platform conversion discards accessible name metadata
- confidence: sure

## The DOM name Control bypasses chord modifier ordering and deduplication
- where: packages/ui/src/components/Keycaps/keyLegendsFromChord.ts:34 (keyLegendsFromChord)
- scenario: On Windows, pass Mod+Control+Z using Control as the documented KeyboardEvent.key spelling. The resulting sequence contains two Ctrl chips for one physical modifier. Control misses the canonical modifier-name lookup, then keyLegendFromKey converts it to Ctrl after the Mod alias has already been handled. Control+Meta+Z also returns Meta before Control from the helper.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: DOM modifier names are resolved after chord modifier processing
- confidence: sure

## Bank fitting subtracts tracking for combining marks that add no spacing
- where: packages/ui/src/components/Keycaps/legendMeasure.ts:81 (fitForm)
- scenario: Use a decomposed accented letter such as e plus combining acute for a fixed key in a bank with positive letter spacing. The font draws one typographic character unit, but the fitting calculation reserves two units of tracking and can shrink the bank earlier than for the visually identical precomposed é.
- evidence: read
- severity: low
- fix:
- size: function
- cause: tracking is counted per code point
- confidence: sure

## A fixed key with an inline font size shrinks its neighbors while its own text still overflows
- where: packages/ui/src/components/Keycaps/Keycap.tsx:87 (KeyCap)
- scenario: Use the documented inline style prop to set both width and fontSize on a banked text key, for example a 24px-wide W with a 24px font. The bank computes and publishes a scale from that key, but the inline fontSize overrides the stylesheet declaration that consumes the scale. Its neighbors shrink while the W remains at 24px.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/Keycaps.module.css
- size: function
- cause: inline font size bypasses the scaled font declaration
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
