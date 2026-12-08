## Distinct modifiers disappear when their display labels match
- where: packages/ui/src/components/Keycaps/keyLegendsFromChord.ts:20 (keyLegendsFromChord)
- scenario: Render `Ctrl+Alt+K` with `{ platform: 'windows', labels: { ctrl: 'Mod', alt: 'Mod' } }`. The result has one modifier chip followed by K. Both physical modifiers are required and should get a chip. Deduplication is intended for equivalent pairs such as Mod and Ctrl on Windows.
- evidence: read
- severity: low
- fix:
- size: function
- cause: deduplicating display labels instead of resolved modifier identities
- confidence: sure

## Customized modifier legends lose their separator and ordering semantics
- where: packages/ui/src/components/Keycaps/Keycaps.tsx:50 (KeySequence)
- scenario: Pass `keyLegendsFromChord('Mod+Shift+Z', { platform: 'windows', labels: { shift: 'Maj' } })` to a default KeySequence. It displays `Ctrl + Maj + Z` because Maj is absent from the built-in legend set. The default join should leave the two modifiers unjoined. With Mod relabeled instead, the sort also moves the unchanged Shift chip ahead of Mod.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/keyLegendsFromChord.ts, packages/gestures/src/ui/keyLegendsFromMods.ts
- size: design
- cause: inferring modifier identity from localized display text
- confidence: sure

## Decomposed letters stay lowercase in Apple-style key legends
- where: packages/ui/src/components/Keycaps/keyGlyph.ts:7 (keyGlyph)
- scenario: `keyGlyph('e\u0301')` receives one visible lowercase é, as can be produced by an input method. It returns the lowercase sequence while the precomposed `keyGlyph('é')` returns É. The documented single-character casing should apply to both forms.
- evidence: read
- severity: low
- fix: packages/gestures/src/ui/keyLegendsFromMods.ts
- size: line
- cause: detecting single characters by UTF-16 length
- confidence: sure

## A line break after a chord separator turns a modifier into a literal key label
- where: packages/ui/src/components/Keycaps/keyLegendsFromChord.ts:15 (keyLegendsFromChord)
- scenario: A prose chord written as `Mod+\nShift+Z` yields a literal key with label `Mod+\nShift` followed by Z. The helper trims space around parts and should recognize Mod, Shift and Z here just as it does when a space follows the first plus.
- evidence: read
- severity: low
- fix:
- size: line
- cause: dot lookahead excludes line terminators
- confidence: sure

## The modifier story cannot demonstrate Win or Super with its Command glyph
- where: packages/ui/src/components/Keycaps/keycapLegends.story.ts:6 (relabel)
- scenario: In the Modifier story select Windows or Linux and the text legend style. The story tells readers to try these controls for Win or Super, but its default ⌘ is always mapped through logical Mod, which produces Ctrl on both platforms. Physical Meta gives the named substitution.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/Keycap.stories.tsx
- size: line
- cause: story conflates physical Meta and logical Mod
- confidence: sure

## Releasing one of two held Command keys extinguishes other held keys
- where: packages/ui/src/components/Keycaps/useHeldKeys.ts:28 (useHeldKeys)
- scenario: On macOS hold both Command keys and K, then let go of only the left Command key. MetaRight stays tracked, but K immediately disappears while it is still down. Recovery for suppressed key-ups should wait until Command is no longer held.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Command recovery ignores the remaining Command key
- confidence: sure

## A held-key tracker bound to an iframe window misses that window's blur
- where: packages/ui/src/components/Keycaps/useHeldKeys.ts:41 (useHeldKeys)
- scenario: From the parent page, bind the hook to a same-origin iframe's contentWindow. Hold a key with focus inside the frame, then move focus to the parent and release the key there. Blur fires on the frame window while the hook listens for blur on the parent window. The last key can stay highlighted until the parent window itself blurs or another matching key-up reaches the frame.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus-loss listener always uses the ambient window
- confidence: likely

## Fitting a keycap inside a generic fit scope changes it outside a KeyBank
- where: packages/ui/src/components/Keycaps/useLegendFit.ts:34 (useLegendFit)
- scenario: Put a fixed Backspace cap inside a custom FitScope that runs a scale stage for another component and publishes a different CSS property. The cap measures and can abbreviate to Bksp even though the KeyCap contract confines fitting to a KeyBank. It also contributes its scale to the other component's stage while its own CSS ignores that stage's published property.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: treating any fit scale stage as the KeyBank's stage
- confidence: sure

## An inner bank with only wrapped and loose keys inherits the outer bank's shrink
- where: packages/ui/src/components/Keycaps/Keycaps.module.css:104 (key)
- scenario: Nest a KeyBank containing a loose Escape label inside a KeyBank whose other fixed keys need a scale of 0.6. The inner bank has no measured shared member, so its stage leaves the scale property absent and its loose label prints at 0.6 from the outer bank. The inner bank's loose member should use its own bank's full-size default when that bank has no shared constraint.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/KeyBank.tsx, packages/ui/src/components/Keycaps/legendMeasure.ts
- size: function
- cause: inherited scale has no default at the bank boundary
- confidence: sure

## A key whose icon fits at full size can shrink its entire bank
- where: packages/ui/src/components/Keycaps/legendMeasure.ts:50 (readRoom)
- scenario: At the standard 22 px key height a square arrow key has 19 px of client height after the 1 px top and 2 px bottom borders. Its 13 px legend produces a 16.25 px icon, which fits inside that height. readRoom deducts another 4 px for border clearance, counts only 15 px as available and drives the arrow and its bank peers below full size.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: border height deducted from an already border-exclusive measurement
- confidence: sure

## A custom full keyboard layout loses leading offsets
- where: packages/ui/src/components/Keycaps/keyboardLayout.ts:154 (placeKeys)
- scenario: Give an unfiltered diagram one bank at x=2, y=1 with one unit key, or start its first row with a leading gap. The placement subtracts the smallest occupied coordinates and moves the first key to (0, 0), erasing the layout's requested leading space. The placement contract calls for this crop when a subset is requested.
- evidence: read
- severity: low
- fix:
- size: function
- cause: subset normalization runs on the full layout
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
