## A standalone keycap changes CSS keyword font sizes
- where: packages/ui/src/components/Keycaps/Keycap.tsx:86 (KeyCap)
- scenario: Set the document root to `font-size: 20px` and render a standalone keycap with `style={{ fontSize: 'medium' }}`. The keycap uses 20px because its inline style is translated to `1rem`, whereas CSS `medium` still uses the browser's default font size, ordinarily 16px. A keycap outside a bank has no scale to apply and can honor the original inline size.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/scalableFontSize.ts
- size: function
- cause: keyword size approximations applied unconditionally
- confidence: sure

## A non-modifier label override can become a modifier in a key sequence
- where: packages/ui/src/components/Keycaps/Keycaps.tsx:48 (KeySequence)
- scenario: Give `keyLegendsFromChord('Alt+Escape', { platform: 'windows', labels: { Escape: 'Ctrl' } })` to `KeySequence`. The Escape chip is classified as a second modifier, so the default sequence renders `Alt Ctrl` with no separator. The escaped key's new label should leave it in the non-modifier group and render `Alt + Ctrl`. The documented override explicitly allows replacing a key's legend with one from the modifier table.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/keyLegendsFromMods.ts
- size: line
- cause: known non-modifiers fall back to visual inference
- confidence: sure

## A Space in the middle of a chord consumes the next key
- where: packages/ui/src/components/Keycaps/keyLegendsFromChord.ts:16 (chordParts)
- scenario: Parse `'Ctrl+ +K'` for Windows. The documented Space spelling is a part containing one space, and the chord accepts multiple keys. The plus after that space is treated as literal because the pending part trims to empty, yielding chips for Ctrl and +K. It should yield Ctrl, Space, and K.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/keyLegendsFromChord.ts
- size: function
- cause: separator detection discards the Space key's token
- confidence: sure

## A formatted Windows shortcut loses the boundary before a combining-mark key
- where: packages/ui/src/components/Keycaps/keyLegendsFromFormatted.ts:12 (spelledParts)
- scenario: Format `{ key: '\u0651', mod: true, shift: true }` for Windows, using the shadda key output on an Arabic keyboard. The formatter produces `Ctrl+Shift+ّ`. The final joining plus and shadda are one grapheme, so the parser skips the plus and returns `Ctrl` and `Shift+ّ` as two chips. It should return separate Ctrl, Shift, and shadda chips.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/keyLegendsFromFormatted.ts
- size: function
- cause: grapheme segmentation crosses a serialized token boundary
- confidence: sure

## A removed focused child can leave an element's key highlights stuck
- where: packages/ui/src/components/Keycaps/useHeldKeys.ts:51 (useHeldKeys)
- scenario: Mount the hook on a persistent editor element, hold a key while a transient input inside it has focus, and remove the input before releasing the key. In Chromium, removal of the focused input can leave the element without a focusout event. The window still has focus and the key-up targets the body, so none of the hook's clearing paths runs. The key remains highlighted after it has been released.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/useHeldKeys.ts
- size: function
- cause: key-up tracking is scoped to the original focus subtree
- confidence: likely

## The fit ignores word spacing on a keycap
- where: packages/ui/src/components/Keycaps/legendMeasure.ts:85 (fitForms)
- scenario: Put a fixed-width `KeyCap` labeled `Page Up` in a bank and give it `style={{ width: 62, wordSpacing: '1em' }}`. The canvas measures the label with default word spacing, while the displayed label adds an em at the space. A box between those two widths is accepted at full scale, so the chip overflows even though the bank could shrink it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/legendMeasure.ts, packages/ui/src/components/Keycaps/Keycap.tsx
- size: function
- cause: measurement omits CSS word spacing
- confidence: sure

## A portaled key shrinks its bank but does not receive the shared scale
- where: packages/ui/src/components/Keycaps/useLegendFit.ts:49 (useLegendFit)
- scenario: Put a narrow fixed-width `KeyCap` labeled `Home` in a portal to the document body while keeping the portal under a `KeyBank` in React. The key registers through context and its measurement shrinks the ordinary keys, but the portaled key is outside the bank's CSS inheritance tree. It still prints at full size, so the member that needed the shrink overflows.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/useLegendFit.ts, packages/ui/src/components/Keycaps/keyBankContext.ts, packages/ui/src/components/Keycaps/KeyBank.tsx, packages/ui/src/components/FitLabel/fitScale.ts
- size: design
- cause: membership uses React ancestry and shared scaling uses DOM ancestry
- confidence: sure

## Optional shortcut keys sound the same as required keys
- where: packages/ui/src/components/Keycaps/Keycap.tsx:103 (KeyCap)
- scenario: Render `ShortcutKeys` from `{ key: 'z', shift: 'optional' }` and then from `{ key: 'z', shift: true }`. Both expose the same Shift and Z to assistive technology because the optional state changes only the chip's CSS. A user listening to the shortcut cannot tell that Shift can be omitted in the first version.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/Keycap.tsx
- size: function
- cause: optionality is conveyed only by styling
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

<!-- done: 8 findings, files read: 21 -->
