## The palette preview is squeezed out on narrow screens
- where: apps/theme-editor/src/PaletteLab.module.css:12 (.layout)
- scenario: Open the palette lab in a phone-sized viewport. The controls reserve 320px before the gap and page padding, so the preview can have a zero-width track or only a sliver for its preset buttons, status, and swatches. Both regions should remain usable at that width.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed two-column layout without a narrow-screen rule
- confidence: sure

## A hash change within the same route skips URL normalization
- where: apps/theme-editor/src/App.tsx:15 (App)
- scenario: From #/theme, navigate to #theme. The shared hook accepts both spellings and returns theme, so the effect does not run and the noncanonical hash remains. Loading #theme on mount does rewrite it to #/theme. The same discrepancy occurs when changing from #/palette to an unknown fragment that falls back to palette.
- evidence: read
- severity: low
- fix: apps/shared/hashRoute.ts
- size: function
- cause: normalization is keyed by the decoded route
- confidence: sure

## Cycle participants are never marked in the pin repair list
- where: apps/theme-editor/src/PinRepair.tsx:82 (PinRepair)
- scenario: A draft has unrelated pins before two pins a and b whose values are {b} and {a}. The engine reports the cycle and names both pins, but named excludes both references because they target existing pins. The two repair candidates stay in their original positions with no marker, even though the repair list promises to put the pins named in the error first.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing-reference heuristic also handles cycle errors
- confidence: sure

## Undo groups separate pin actions together
- where: apps/theme-editor/src/PaletteLab.tsx:40 (PaletteLab)
- scenario: Click two different source swatches in quick succession. Both clicks use the same anchors coalescing key inside the history hook's 500 ms window, so Undo removes both pins. A discrete pin action should be independently undoable, while repeated input during one color gesture can share a step.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/SwatchPanel.tsx, apps/theme-editor/src/AnchorList.tsx, apps/theme-editor/src/useLabHistory.ts
- size: design
- cause: one coalescing key for all anchor changes
- confidence: sure

## Canceling a color edit can change the anchor's numeric settings
- where: apps/theme-editor/src/AnchorList.tsx:25 (AnchorList)
- scenario: Set a pin's lightness to 0.60 in the numeric field, preview a different color, and cancel. ColorField sends the original preview hex back through onInput. AnchorList decodes that quantized RGB value into new hue, lightness and chroma, so the original coordinates are lost even though the chip looks the same. Cancel should restore the original anchor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: restoring from preview hex instead of the original anchor
- confidence: sure

## Files read

apps/theme-editor/src/AnchorList.tsx
apps/theme-editor/src/App.tsx
apps/theme-editor/src/HistorySlot.tsx
apps/theme-editor/src/LayerRail.tsx
apps/theme-editor/src/PaletteLab.module.css
apps/theme-editor/src/PaletteLab.tsx
apps/theme-editor/src/PalettePreview.tsx
apps/theme-editor/src/PinIcon.tsx
apps/theme-editor/src/PinRepair.tsx

<!-- done: 5 findings, files read: 9 -->
