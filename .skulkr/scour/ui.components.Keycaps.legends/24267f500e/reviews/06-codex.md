## The Control spelling bypasses chord modifier deduplication
- where: packages/ui/src/components/Keycaps/keyLegendsFromChord.ts:34 (keyLegendsFromChord)
- scenario: On Windows, render the documented DOM key name with `keyLegendsFromChord('Mod+Control+Z', { platform: 'windows' })`. The Mod chip and the Control chip both print Ctrl. `Mod+Ctrl+Z` displays Ctrl once for the same physical modifier.
- evidence: read
- severity: medium
- size: function
- cause: modifier aliases are deduplicated before the DOM key name is resolved
- confidence: sure

## Shortcut order reverses in right-to-left prose
- where: packages/ui/src/components/Keycaps/Keycaps.module.css:23 (.keys)
- scenario: Render the documented `Loupe ▸ 2` sequence inside Arabic prose under `dir="rtl"`. The flex row places the leader on the right and the key on the left while the literal ▸ still points right, toward the leader. The keyboard notation needs its own direction so the arrow points from the leader to the key.
- evidence: read
- severity: medium
- size: line
- cause: the flex row inherits the paragraph's direction
- confidence: sure

## Changing an explicit font size defeats bank fitting
- where: packages/ui/src/components/Keycaps/legendMeasure.ts:46 (readRoom)
- scenario: Put a fixed-width `KeyCap` labeled `Page Up` in a bank and pass `style={{ width: 42, fontSize: 18 }}`. The matcher requests a smaller scale but the inline font size wins over the stylesheet declaration that applies it. On a later resize, readRoom also divides the unchanged 18px by the published scale and measures a larger base font. The text should fit at the measured scale, with 18px as its starting size.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/Keycap.tsx, packages/ui/src/components/Keycaps/Keycaps.module.css
- size: function
- cause: the measurement assumes the computed font size always includes the bank scale
- confidence: sure

## A keybank measures missing icons as if they were drawn
- where: packages/ui/src/components/Keycaps/legendMeasure.ts:75 (fitForm)
- scenario: Render a bank with a small fixed-width arrow chip and a wide letter chip outside an icon provider. The arrow falls back to the font's character, but the measurement uses the 1.25em square from the absent SVG. For a font whose arrow fits at full size, the fictitious square can still shrink every shared legend in the bank. Adding or removing the provider also does not itself rejoin the fit stage.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/Keycap.tsx, packages/ui/src/components/Keycaps/useLegendFit.ts
- size: design
- cause: icon availability is known to rendering only
- confidence: sure

## A stopped focusout leaves keys lit after focus exits an element
- where: packages/ui/src/components/Keycaps/useHeldKeys.ts:52 (useHeldKeys)
- scenario: Track an editor subtree containing a text field whose own focusout handler stops propagation. Hold Shift and move focus to a button outside the editor in the same window. The hook captures the keydown, misses the bubbling focusout, and never sees the keyup at the outside button. The diagram keeps Shift lit until a subsequent clear.
- evidence: read
- severity: medium
- size: line
- cause: focusout uses bubbling while key tracking uses capture
- confidence: sure

## A bank can reuse a spelling from an obsolete fit
- where: packages/ui/src/components/Keycaps/useLegendFit.ts:47 (useLegendFit)
- scenario: Fit a fixed Page Up key in a narrow visible bank using a custom two-line spelling, then hide the bank and change its spellings or turn wrapping off while keeping the label and fixed status. The new subscription measures zero room and never calls onFit. The old spelling continues to be rendered in the DOM despite the changed options, until a successful measurement.
- evidence: read
- severity: low
- size: function
- cause: the saved fit is validated only against the label
- confidence: sure

## A fixed bank key keeps stale measurements when inherited typography changes
- where: packages/ui/src/components/Keycaps/Keycap.tsx:86 (KeyCap)
- scenario: Set a fixed-size bank of ShortcutKeys chips inside a UI whose theme can switch between two already loaded font families. The shortcut CSS inherits the font, but the computed family can change without a new font-load event, a key resize, or any change to the look string. The bank can keep using the old scale and spelling after the switch.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Keycaps/useLegendFit.ts
- size: design
- cause: the measurement invalidation only sees explicit key props, box size, and font loads
- confidence: sure

## The two Return symbols render the same icon in different key widths
- where: packages/ui/src/components/Keycaps/Keycap.tsx:12 (inferKeycapKind)
- scenario: Render `label="⏎"` and `label="↵"` as Return legends. Both resolve to keyReturn and the same spoken name, but the first gets a square chip while the second gets a wide chip. Selecting the symbol spelling unexpectedly changes the Return key's width class.
- evidence: read
- severity: low
- size: line
- cause: the wide glyph table omits a supported Return alias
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
