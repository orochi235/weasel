## A key loses its spoken symbol name when its legend is shortened
- where: packages/ui/src/components/Keycaps/Keycap.tsx:93 (KeyCap)
- scenario: Put a narrow fixed key labeled ↑ in a KeyBank with a custom shorter text spelling such as U. When the alternate wins, KeyCap looks up U and reads the letter instead of announcing Up Arrow, although the represented key has stayed the same.
- evidence: read
- severity: low
- size: line
- cause: fallback name keyed by the fitted spelling
- confidence: sure

## Fixed keys can overflow when their font uses small caps
- where: packages/ui/src/components/Keycaps/legendMeasure.ts:71 (readRoom)
- scenario: Set fontVariantCaps to small-caps on a fixed-width key labeled Home in a KeyBank. The browser shapes the lowercase letters as small capitals, but fitForms measures normal mixed-case Home. With a font whose small capitals make the legend wider, a key sized between the two widths keeps a scale that overflows its room.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/Keycap.tsx
- size: function
- cause: canvas measurement omits the rendered font variant
- confidence: sure

## Fixed keys ignore word spacing when fitting multiword labels
- where: packages/ui/src/components/Keycaps/legendMeasure.ts:104 (fitForm)
- scenario: Render a fixed Page Up legend with wordSpacing: 8 inside a KeyBank. Give the key room for the ordinary text but less than eight pixels to spare. The fit accepts the ordinary width at full scale while the space in the rendered chip has eight extra pixels and the legend spills into the padding or outside the chip.
- evidence: read
- severity: low
- size: function
- cause: text measurement models letter spacing alone
- confidence: sure

## A focused control removed from the target can leave keys lit
- where: packages/ui/src/components/Keycaps/useHeldKeys.ts:52 (useHeldKeys)
- scenario: Track an editor element and press a key inside an input that the editor unmounts on keydown, such as Escape closing an inline rename field. When Chromium drops focus on removal without delivering focusout to the editor, keyup targets the document body. The window stays focused and the held set retains Escape, so the diagram keeps it lit after release.
- evidence: read
- severity: medium
- size: function
- cause: key releases are observed only inside the target
- confidence: likely

## Moving between slotted controls clears keys still held inside the target
- where: packages/ui/src/components/Keycaps/useHeldKeys.ts:46 (useHeldKeys)
- scenario: Track a shadow-tree wrapper around a slot and hold Shift while tabbing between two buttons assigned to that slot. The wrapper receives keyboard events from both buttons through the slot. The focusout destination is a light-DOM button, so contains returns false and the diagram clears Shift even though focus is still within the tracked event subtree.
- evidence: read
- severity: low
- size: function
- cause: DOM containment is used for a composed event path
- confidence: sure

## Valid CSS font-size values can invalidate the legend font size
- where: packages/ui/src/components/Keycaps/scalableFontSize.ts:13 (scalableFontSize)
- scenario: A themed KeyCap receives style fontSize set to var(--shortcut-size, small), and the theme leaves the variable unset. CSS resolves the fallback to small, but KeyCap puts it inside calc(small * scale), which is invalid. The key inherits its parent's size instead of using the requested small size as the base.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Keycaps/Keycap.tsx, packages/ui/src/components/Keycaps/Keycaps.module.css
- size: design
- cause: keyword resolution happens before CSS substitutes variables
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

<!-- done: 6 findings, files read: 21 -->
