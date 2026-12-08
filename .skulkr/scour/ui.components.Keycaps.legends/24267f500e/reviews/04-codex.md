## A literal Space key disappears from a chord
- where: packages/ui/src/components/Keycaps/keyLegendsFromChord.ts:13 (keyLegendsFromChord)
- scenario: Pass the DOM Space value ' ' as the chord, or 'Ctrl+ ' for Ctrl plus that key. Trimming removes the key, so the first renders no chips and the second renders Ctrl and a literal plus instead of Ctrl and Space.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: trimming the raw key before parsing
- confidence: sure

## Chord deduplication uses the printed label as the modifier identity
- where: packages/ui/src/components/Keycaps/keyLegendsFromChord.ts:20 (keyLegendsFromChord)
- scenario: On Windows, format 'Mod+Ctrl+Z' with labels { mod: 'Control', ctrl: 'Ctrl' }. It renders two chips for the same physical modifier. On macOS, give mod and ctrl the same custom label, and it instead drops one of two distinct required modifiers.
- evidence: read
- severity: low
- fix:
- size: function
- cause: deduplicating labels instead of platform-resolved modifiers
- confidence: sure

## Localized modifier legends lose their ordering and separator behavior
- where: packages/ui/src/components/Keycaps/Keycaps.tsx:51 (KeySequence)
- scenario: Render the result of keyLegendsFromChord('Mod+Shift+Z', { platform: 'macos', labels: { mod: 'Befehl' } }) in a default KeySequence. It moves Shift ahead of Befehl and inserts a plus between them because only built-in spellings are recognized as modifiers. Both chips should stay in the modifier group in their original order.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/keyLegendsFromMods.ts
- size: design
- cause: inferring modifier identity from presentation text
- confidence: sure

## Formatted shortcut leaders split labels that contain the printed separator
- where: packages/ui/src/components/Keycaps/ShortcutKeys.tsx:18 (partsFromLegend)
- scenario: Format a shortcut whose one keymap has the label 'View ▸ Zoom', then pass the resulting string to ShortcutKeys. It renders two leader steps, View and Zoom. Passing the same shortcut as data renders one step with the full label.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/formatShortcut.ts
- size: design
- cause: unescaped separator in formatted leader labels
- confidence: sure

## Symbol keycaps can render blank when the icon table is absent
- where: packages/ui/src/components/Keycaps/Keycap.tsx:77 (KeyCap)
- scenario: Render a standalone KeyCap with label '→' in a production app without the UI icon table, or before the relevant table loads. Icon returns null, while the character is visually clipped. The cap should show its character until the glyph is available.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/Keycaps.module.css
- size: function
- cause: hiding the text based on a glyph reference rather than glyph availability
- confidence: sure

## A generic fit scope fits keys outside any KeyBank
- where: packages/ui/src/components/Keycaps/useLegendFit.ts:34 (useLegendFit)
- scenario: Use the README's generic FitScope with a scale property of '--fit-scale' around a KeyCap labeled 'F1' with an explicit width. The cap becomes banked, loses its normal function-key size and can change spelling or shrink other labels using the generic stage. KeyCap documents that this fitting happens inside a KeyBank, and its stylesheet consumes '--key-legend-scale'.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/KeyBank.tsx, packages/ui/src/components/Keycaps/keyBankContext.ts
- size: function
- cause: discovering the fit stage independently of the bank that owns it
- confidence: sure

## Changing font weight can leave a bank fitted to the old text metrics
- where: packages/ui/src/components/Keycaps/useLegendFit.ts:42 (useLegendFit)
- scenario: A fixed-width KeyCap fits in a bank at normal weight. Update its inline fontWeight to bold, choosing a legend that only just fit at normal weight. The box, label and font prop stay the same, so the scale stage receives no rejoin, resize or font-loading notification when the bold face is already loaded. The bank keeps the old scale and the legend can overflow.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fit invalidation ignores changes to text metrics from styles
- confidence: sure

## The fit calculation scales letter spacing that CSS keeps fixed
- where: packages/ui/src/components/Keycaps/legendMeasure.ts:65 (fitForms)
- scenario: Give a fixed key a positive pixel letterSpacing and a label whose full-size width exceeds its box. The measured width includes the full tracking, then fitForm uses the width ratio to shrink the font. The CSS keeps the same pixel tracking after the font shrinks, leaving a legend wider than the calculated fit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: treating absolute tracking as proportional to font size
- confidence: sure

## Unfiltered keyboard layouts discard their authored leading offset
- where: packages/ui/src/components/Keycaps/keyboardLayout.ts:154 (placeKeys)
- scenario: Place a complete custom layout whose first bank starts at x=2 and y=1, or whose first key comes after a gap. The first key moves to (0,0) and the reported dimensions lose the leading space. The coordinates are relative to the diagram origin and the documented crop is for calls supplying an 'only' filter.
- evidence: read
- severity: low
- fix:
- size: function
- cause: applying the subset normalization to full layouts
- confidence: sure

## Switching focus within an iframe target clears keys still held
- where: packages/ui/src/components/Keycaps/useHeldKeys.ts:36 (useHeldKeys)
- scenario: From a parent page, pass a same-origin iframe's container to useHeldKeys. Hold Shift on a child and press Tab to move to another child of the same container. The iframe's DOM nodes fail the parent realm's instanceof Node checks, so focusout clears Shift even though its key-up still belongs to that container. The same hook also listens for blur on the parent window rather than on the iframe window.
- evidence: read
- severity: low
- fix:
- size: function
- cause: using the hook's realm for target containment and blur
- confidence: sure

## A repeated keydown cannot restore a held key after focus returns
- where: packages/ui/src/components/Keycaps/useHeldKeys.ts:17 (useHeldKeys)
- scenario: Keep an auto-repeating key held while moving focus out of an element and then back with the mouse. Focusout clears the set and subsequent repeat keydowns are discarded, so the diagram stays unlit until the key is released and pressed again. A repeat event received on the target is evidence the key is currently held.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ignoring repeat events even for missing codes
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
<!-- done: 11 findings, files read: 20 -->
