## The fixed controls column crowds out the palette preview on phones
- where: apps/theme-editor/src/PaletteLab.module.css:10 (.layout)
- scenario: Open Palette Lab on a 320 px-wide phone → the first grid track takes 320 px before gaps and shell padding, collapsing the preview track to zero and leaving its output and controls inaccessible. Both panels should remain usable at that width.
- evidence: read
- severity: medium
- size: function
- cause: fixed grid track without a narrow layout
- confidence: sure

## Canceling an anchor color edit can change the anchor's numeric values
- where: apps/theme-editor/src/AnchorList.tsx:25 (AnchorList)
- scenario: Set a pinned anchor's lightness to 0, then start and cancel an in-progress color edit. ColorField sends the starting RGB back through onInput. The starting RGB is black, so conversion back to OKLCH overwrites the stored hue and chroma with black's coordinates. Raising the lightness afterward no longer recovers the color. Cancel should preserve the original anchor, including coordinates that its RGB preview cannot represent.
- evidence: read
- severity: medium
- size: function
- cause: cancellation restores a conversion of the preview hex
- confidence: sure

## Rapid independent pin actions are undone together
- where: apps/theme-editor/src/PaletteLab.tsx:40 (PaletteLab)
- scenario: Click two distinct swatches in quick succession within the 500 ms history window, then press Undo. Both newly pinned swatches disappear because the lab supplies the same coalescing key for both actions. Undo should reverse the most recent pin and leave the earlier one in place.
- evidence: read
- severity: medium
- size: design
- cause: all anchor actions share a gesture coalescing key
- confidence: sure

## Editing an anchor can create duplicate pins that the swatch panel would reject
- where: apps/theme-editor/src/AnchorList.tsx:25 (AnchorList)
- scenario: Pin two different hex colors, then use the first anchor's color field to set it to the second's exact hex. Both pins now occupy palette slots with the same color and can make the separation gates impossible. The swatch panel rejects the same duplicate when adding a pin, so editing should enforce the same uniqueness rule.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/SwatchPanel.tsx
- size: function
- cause: duplicate-color validation applies only to addition
- confidence: sure

## Pin repair fails to prioritize the pin named by a qualified dangling reference
- where: apps/theme-editor/src/PinRepair.tsx:41 (named)
- scenario: Open a broken draft containing a pin named accent with value {color.missing}, alongside other pins. The engine reports Token "accent" references "missing", which is not defined, but the repair UI looks for color.missing in the error and never checks the owning token. The accent row gets neither the priority nor the error marker. The same omission leaves all rows unmarked for a cycle made entirely of pins, since every target in the cycle is filtered out.
- evidence: read
- severity: low
- size: function
- cause: suspect matching uses raw target text and ignores error ownership
- confidence: sure

## Route normalization misses hash changes that resolve to the current route
- where: apps/theme-editor/src/App.tsx:12 (App)
- scenario: While #/palette is open, change the fragment to #palette or remove it. The hash router still returns palette, so the effect does not run and the alias or empty hash remains. Loading the same URL from scratch does normalize it to #/palette.
- evidence: read
- severity: low
- size: function
- cause: normalization depends on parsed route instead of raw hash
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

<!-- done: 6 findings, files read: 9 -->
