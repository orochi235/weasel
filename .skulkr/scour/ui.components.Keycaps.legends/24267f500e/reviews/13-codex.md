## A non-modifier with a modifier-shaped custom legend is moved ahead of other keys
- where: packages/ui/src/components/Keycaps/Keycaps.tsx:48 (KeySequence)
- scenario: Pass `keyLegendsFromChord('A+B', { labels: { B: 'Alt' } })` to `KeySequence`. The output shows Alt before A because the formatter leaves modifier metadata unset on the B legend and the sequence infers Alt as a modifier. Both chips are keys and should keep their original order and width classification.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/keyLegendsFromMods.ts
- size: function
- cause: known non-modifier identity is passed as unspecified
- confidence: sure

## Width overrides leave flex keycaps free to shrink
- where: packages/ui/src/components/Keycaps/Keycaps.module.css:200 (.key[data-sized])
- scenario: Use the documented `style.width` override for a space bar in a flex keyboard row with less space than the sum of its key widths. The width override removes the minimum and leaves the default flex shrink factor in effect, so the space bar contracts. The documented layout width should be the width the key gets.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/Keycap.tsx
- size: line
- cause: fixed-width flex items retain the default shrink factor
- confidence: sure

## A held key stays lit when the focused child is removed
- where: packages/ui/src/components/Keycaps/useHeldKeys.ts:51 (useHeldKeys)
- scenario: Track a persistent editor element, hold Shift in a focused input inside it, and remove that input before releasing Shift in Chromium. Removing the focused input can move focus to the body without dispatching focusout. The window stays focused and the keyup goes to the body, so the diagram keeps Shift lit until some later reset.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release tracking is confined to the original subtree
- confidence: likely

## KeyBank fits custom line heights as though they were the defaults
- where: packages/ui/src/components/Keycaps/legendMeasure.ts:75 (readRoom)
- scenario: Give a fixed key in a bank `style={{ width: 44, height: 22, fontSize: 13, lineHeight: 2 }}`. With a short legend such as A the fit keeps full scale, budgeting 13px for its one line even though the rendered line box is 26px tall against 19px of content height. The bank should shrink to accommodate the applied line height. It also needs to measure a line-height-only prop change on an already mounted key.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/Keycap.tsx, packages/ui/src/components/Keycaps/Keycaps.module.css
- size: function
- cause: fitting hard-codes line metrics
- confidence: sure

## Changing a root font size changes the meaning of a keycap's CSS font-size keywords
- where: packages/ui/src/components/Keycaps/scalableFontSize.ts:4 (scalableFontSize)
- scenario: In an app with `html { font-size: 62.5% }` for rem-based sizing, render a standalone key with `style={{ fontSize: 'medium' }}`. It prints at 10px with usual browser settings because the helper substitutes 1rem. CSS medium in that same app is still the browser's medium size, typically 16px. The same issue affects other absolute-size keywords.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/Keycap.tsx, packages/ui/src/components/Keycaps/Keycaps.module.css
- size: design
- cause: browser font-size keywords are approximated from the author-defined root size
- confidence: sure

## A modifier alias can discard the supplied label for the actual key
- where: packages/ui/src/components/Keycaps/keyLegendsFromChord.ts:44 (keyLegendsFromChord)
- scenario: For Windows, `keyLegendsFromChord('Control+Z', { platform: 'windows', labels: { Control: 'Strg' } })` prints Strg. A chord that names that same physical key through both aliases, `Mod+Control+Z`, prints Ctrl and drops the explicit Control label. The physical key should still draw once and retain the override supplied for it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: alias is deleted before legend overrides are resolved
- confidence: sure

## The story's relabeling turns an explicitly non-modifier key into a modifier
- where: packages/ui/src/components/Keycaps/keycapLegends.story.ts:24 (relabelKeys)
- scenario: In the KeySequence story's keys control, enter `[{ "label": "K" }, { "label": "⌘", "modifier": false }]` to demonstrate a custom printed symbol on a regular key. The spread replaces `modifier: false` with true, so the story moves the symbol before K and suppresses the separator. The same keys passed to the component keep their input order and have a separator.
- evidence: read
- severity: low
- fix:
- size: line
- cause: story relabeling overwrites explicit key identity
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
