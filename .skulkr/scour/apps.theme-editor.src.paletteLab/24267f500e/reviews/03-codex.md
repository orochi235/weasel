## Narrow windows squeeze the palette preview out of the editor
- where: apps/theme-editor/src/PaletteLab.module.css:12 (.layout)
- scenario: Open the palette lab in a 320 CSS-pixel viewport or zoom until the available width is 320 pixels. The constraints track alone takes 320 pixels and the gap takes additional space, leaving a zero-width preview track. The preview and its copy button should remain reachable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed sidebar width without a narrow layout
- confidence: sure

## Changing the hash within the same route skips canonicalization
- where: apps/theme-editor/src/App.tsx:16 (App)
- scenario: While on `#/palette`, navigate to `#palette` or an unknown hash. The hash hook still returns `palette`, so the effect does not run and the stale hash remains. Loading either hash directly normalizes it to `#/palette`.
- evidence: read
- severity: low
- fix: apps/shared/hashRoute.ts
- size: function
- cause: effect depends on the resolved route only
- confidence: sure

## All anchor edits share one undo coalescing key
- where: apps/theme-editor/src/PaletteLab.tsx:40 (PaletteLab)
- scenario: Pin two different swatches in quick succession within the 500 ms history coalescing window. Both operations use `anchors` and collapse into one history step. Undo removes both pins instead of undoing the most recent pin.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/AnchorList.tsx, apps/theme-editor/src/SwatchPanel.tsx
- size: design
- cause: one history key for unrelated anchor operations
- confidence: sure

## Canceling a color pick can change an anchor's numeric settings
- where: apps/theme-editor/src/AnchorList.tsx:44 (AnchorList)
- scenario: Pin a color, set its lightness to 0.50, then preview another color in the picker and cancel. ColorField restores the starting hex through onInput. AnchorList converts that 8-bit hex back into coordinates, overwriting the exact lightness and hue and potentially replacing a chroma that had been clipped for display. Cancel should restore the original anchor, including its exact numeric settings.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: picker rollback round-trips through a lossy preview
- confidence: sure

## Recoloring an anchor bypasses the one-pin-per-color rule
- where: apps/theme-editor/src/AnchorList.tsx:25 (AnchorList)
- scenario: Pin two colors and edit the second pin to the first pin's exact hex. The anchor list accepts it even though the color-source panel rejects that duplicate. Both pins consume palette slots and produce identical colors, and toggling that color in the source panel once leaves it pinned.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/SwatchPanel.tsx
- size: function
- cause: duplicate-color validation only runs on addition
- confidence: sure

## Pin repair misses broken group-qualified references
- where: apps/theme-editor/src/PinRepair.tsx:41 (named)
- scenario: Open a theme with a pin value of `{color.old-accent}` after old-accent has been renamed. The resolver strips the group and reports that the pin references `old-accent`. Repair searches the message for `color.old-accent`, so the responsible pin does not get marked or moved to the top.
- evidence: read
- severity: low
- fix:
- size: function
- cause: repair compares raw reference spelling with resolved token names
- confidence: sure

## Pin repair hides the suspect markers for reference cycles
- where: apps/theme-editor/src/PinRepair.tsx:82 (PinRepair)
- scenario: Open a theme whose pins a and b refer to each other. Derive reports a reference cycle and names both pins, but neither receives a suspect marker or priority because named excludes every reference to an existing pin. Repair should identify the pins named in the cycle.
- evidence: read
- severity: low
- fix:
- size: function
- cause: blanket exclusion of references between pins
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

<!-- done: 7 findings, files read: 9 -->
