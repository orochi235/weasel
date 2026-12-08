## Chord conversion drops distinct modifiers with the same custom legend
- where: packages/ui/src/components/Keycaps/keyLegendsFromChord.ts:20 (keyLegendsFromChord)
- scenario: A keyboard with icon-only duplicate labels supplies `{ labels: { ctrl: '●', alt: '●' } }` for `Ctrl+Alt+Z`. Both modifiers are required, but only one modifier chip is returned. Only aliases of the same physical modifier should collapse.
- evidence: read
- severity: low
- fix:
- size: function
- cause: deduplication by display label
- confidence: sure

## Chord conversion loses the literal space key
- where: packages/ui/src/components/Keycaps/keyLegendsFromChord.ts:13 (keyLegendsFromChord)
- scenario: Passing the DOM key value `' '` yields no chips. Passing `'Ctrl+ '` yields one chip reading `Ctrl+`. The documented DOM spelling of the space key should be rendered as Space or ␣, with the Ctrl chip preserved when present.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: trimming the chord before parsing
- confidence: sure

## A fixed key mounted in a hidden panel can stay unfitted after reveal
- where: packages/ui/src/components/Keycaps/legendMeasure.ts:51 (readRoom)
- scenario: Mount a KeyBank in a display:none tab panel with a one-unit fixed Backspace key, then reveal the panel. The join measures a zero-box key and returns null. ResizeObserver can deliver its first observation only when the key gets a box. ScaleStage treats that first observation as the size already measured, so Backspace stays at its unfitted spelling and size until a subsequent resize or font load.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/FitLabel/fitScale.ts
- size: function
- cause: first resize assumes successful initial measurement
- confidence: likely

## Keycaps join generic fit scopes outside a KeyBank
- where: packages/ui/src/components/Keycaps/useLegendFit.ts:34 (useLegendFit)
- scenario: Put a fixed Backspace KeyCap in a generic FitScope with a scale stage and no KeyBank. It can abbreviate itself and drive the unrelated scope's shared scale. Its CSS still reads --key-legend-scale, even if that scope writes to a different property. The key should stay unfitted outside a KeyBank.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scale context used without checking bank context
- confidence: sure

## Changing a fixed key's font through its documented styling props leaves its fit stale
- where: packages/ui/src/components/Keycaps/useLegendFit.ts:42 (useLegendFit)
- scenario: Render a fixed-width key in a bank, then change its className or style.fontFamily from a narrow installed font to a wide installed font. Its fixed content box stays the same size and no font finishes loading. The effect only watches the font prop, so it retains the old spelling and scale even if the new legend overflows.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/Keycap.tsx
- size: function
- cause: style-driven font changes omitted from fit invalidation
- confidence: sure

## Single-line legends can wrap even when wrapping is disabled
- where: packages/ui/src/components/Keycaps/Keycaps.module.css:80 (.key)
- scenario: A fixed Backspace key has a custom spelling such as `Back Space` and a width tight enough that the bank hits its minimum scale. The fit counts that spelling as one line, but normal whitespace handling lets the anonymous flex item break it at the space. It can protrude above and below the chip even with wrap=false. The single-line rendering should match the single-line measurement.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: implicit line breaks in single-line legend CSS
- confidence: sure

## Wide keys silently exceed explicit narrow widths
- where: packages/ui/src/components/Keycaps/Keycaps.module.css:156 (.key[data-kind='wide'])
- scenario: In a compact custom bank, set the width of an Enter chip to 28px with the documented inline width override. The 32px minimum wins and the chip is fitted for a wider box than requested, while square chips obey the same width override.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/Keycap.tsx
- size: function
- cause: intrinsic minimum width applies to explicitly sized chips
- confidence: sure

## Held-key tracking uses the host window for iframe targets
- where: packages/ui/src/components/Keycaps/useHeldKeys.ts:36 (useHeldKeys)
- scenario: Pass a same-origin iframe's editor element as the target. Move focus between two children while a key is down and the host realm's Node check fails, so the key is cleared even though focus stayed inside. With the iframe's Window as target, its blur also never reaches the blur listener on the host window, so keys can stay lit after focus leaves the frame.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus tracking assumes the target's realm is the host realm
- confidence: sure

## A key already held when tracking starts never lights during auto-repeat
- where: packages/ui/src/components/Keycaps/useHeldKeys.ts:17 (useHeldKeys)
- scenario: Hold an arrow key, then move focus into a tracked element while still holding it. Repeating keydowns delivered to the element are ignored, so the diagram stays unlit until the arrow is released and pressed again. A repeat is sufficient evidence that the key is currently held, and the set already suppresses duplicate updates.
- evidence: read
- severity: low
- fix:
- size: line
- cause: repeat filter discards first observed press
- confidence: sure

## Full keyboard placement removes intentional leading space
- where: packages/ui/src/components/Keycaps/keyboardLayout.ts:152 (placeKeys)
- scenario: Place a full custom layout whose sole bank starts at x=1, y=1 and whose first row starts with a one-unit gap. Its first key is placed at (0,0) instead of (2,1), and the full diagram loses that space. The documented top-left crop is for a filtered selection.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unconditional normalization of placement origin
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
<!-- done: 10 findings, files read: 20 -->
