## A fitted abbreviation replaces the key's accessible name
- where: packages/ui/src/components/Keycaps/Keycap.tsx:93 (KeyCap)
- scenario: Render a fixed key labeled Backspace in a narrow KeyBank with wrapping enabled. When it picks Back followed by a newline and space, the accessible content becomes the two fragments of the shortened legend. It should identify the original Backspace key regardless of how the legend fits. The same applies to a one-line abbreviation such as Bksp.
- evidence: read
- severity: medium
- fix: same as where
- size: line
- cause: accessible name derived solely from fitted spelling
- confidence: sure

## Relative tracking can make a key bank shrink further than its legends need
- where: packages/ui/src/components/Keycaps/legendMeasure.ts:37 (readTracking)
- scenario: Mount a fixed key with an ordinary positive em-based letterSpacing in a bank. Its first read has no history and treats the full-size spacing as fixed pixels, subtracting the entire amount from the available width before calculating shrink. A narrow key can pick a different spelling on that pass. If a neighboring key already fixes the shared scale, mounting the tracked key starts it at that scale and its tracking can stay misclassified indefinitely since no proportional change is observed.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/Keycaps.module.css, packages/ui/src/components/Keycaps/Keycap.tsx
- size: design
- cause: tracking units inferred from changes in applied scale
- confidence: sure

## Optional shortcut keys are exposed as required to screen-reader users
- where: packages/ui/src/components/Keycaps/Keycaps.tsx:67 (KeySequence)
- scenario: Read the shortcut produced from keyLegendsFromShortcut({ key: 'z', mod: true, shift: 'optional' }) with a screen reader. Shift has the same accessible content as required Shift, although visually its dotted border indicates that it can be omitted. The spoken sequence should distinguish the optional key.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/Keycap.tsx
- size: function
- cause: optional state is forwarded only as a visual variant
- confidence: sure

## A keycap's medium font size follows a theme's root size instead of the browser keyword
- where: packages/ui/src/components/Keycaps/scalableFontSize.ts:6 (scalableFontSize)
- scenario: In a document with the usual 16px browser default and a theme setting html font-size to 20px, render a KeyCap with style.fontSize set to medium. It prints at 20px outside a bank and uses 20px as its unshrunk size inside one. CSS medium resolves to 16px in that document. The other rem-based absolute keywords have the same dependence on root styling.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/Keycap.tsx, packages/ui/src/components/Keycaps/Keycaps.module.css
- size: design
- cause: keyword conversion assumes the root's computed size is the browser default
- confidence: sure

## The fitter measures lowercase letters when a style prints them uppercase
- where: packages/ui/src/components/Keycaps/legendMeasure.ts:83 (fitForms)
- scenario: Use a fixed-width banked KeyCap with label Home and style.textTransform set to uppercase. At a width between the full-size widths of Home and HOME in a typical proportional font, the fit reports that the full-size legend fits while the actual uppercase text overflows. The fit should use the rendered letterforms.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/Keycap.tsx
- size: function
- cause: measurement omits the computed text transformation
- confidence: sure

## A literal nonbreaking-space key disappears from a chord
- where: packages/ui/src/components/Keycaps/keyLegendsFromChord.ts:21 (chordParts)
- scenario: Pass Alt followed by a plus delimiter and U+00A0, the character emitted by Option+Space on a Mac layout that types a nonbreaking space, with a custom legend label for U+00A0. Only Option is returned. U+00A0 should reach the key legend lookup and print the requested legend. A lone U+00A0 is also rejected by the empty-input guard.
- evidence: read
- severity: low
- fix: same as where
- size: function
- cause: chord whitespace trimming discards literal whitespace keys other than ASCII space
- confidence: sure

## A macOS shortcut can split a modifier-shaped grapheme into two keys
- where: packages/ui/src/components/Keycaps/keyLegendsFromFormatted.ts:30 (keyLegendsFromFormatted)
- scenario: Format { key: '⇧\uFE0F', mod: true } for macOS and pass the result to ShortcutKeys as its legend. The parser peels the shift-shaped base character off the final grapheme, yielding Command, Shift, and a chip containing only a variation selector. The formatted shortcut represents Command and one intact final grapheme.
- evidence: read
- severity: low
- fix: same as where
- size: function
- cause: modifier-prefix scan iterates code points instead of graphemes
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

<!-- done: 7 findings, files read: 21 -->
