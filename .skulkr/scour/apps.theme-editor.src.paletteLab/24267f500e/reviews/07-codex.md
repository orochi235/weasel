## The palette preview collapses at phone widths
- where: apps/theme-editor/src/PaletteLab.module.css:12 (.layout)
- scenario: Open the palette lab in a 320 CSS pixel viewport. The controls track consumes 320px before the gap or surrounding chrome, leaving the preview track zero width and pushing the palette and export control outside the usable pane. The two panes should remain reachable at narrow widths.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fixed two-column layout with no narrow-width breakpoint
- confidence: sure

## Canceled anchor recolors enter undo history
- where: apps/theme-editor/src/AnchorList.tsx:44 (AnchorList)
- scenario: Adjust an anchor in the color picker, pause longer than the history's 500ms coalescing window, then cancel. ColorField sends the starting hex through onInput on cancellation. Both that restoration and the intermediate colors go through PaletteLab's committed update, so Undo can bring back a canceled color. Cancel should restore the anchor without recording the gesture.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/PaletteLab.tsx
- size: design
- cause: picker preview and cancellation use the committed history path
- confidence: sure

## Anchor edits bypass the swatch panel's duplicate-color guard
- where: apps/theme-editor/src/AnchorList.tsx:25 (AnchorList)
- scenario: Pin two different colors, then edit the second anchor with the first anchor's hex. The preview now contains two identical pinned colors and can fail the distance gate with a minimum distance of zero. Adding that same color from the swatch panel is blocked. Editing should enforce the same duplicate rule.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/PaletteLab.tsx, apps/theme-editor/src/SwatchPanel.tsx
- size: design
- cause: duplicate checking lives only in the add UI
- confidence: sure

## The over-capacity warning blames palette gates
- where: apps/theme-editor/src/PaletteLab.tsx:109 (PaletteLab)
- scenario: Pin six colors, reduce the color count to five, and turn off the gates. The generator keeps the first five anchors and skips the hue search, yet the warning still says no arrangement satisfies the gates and that the preview is the closest attempt. The warning should identify that the requested count excludes a pin, as the following diagnostic already does.
- evidence: read
- severity: low
- fix:
- size: line
- cause: all infeasibility uses a gate-specific heading
- confidence: sure

## Pin repair highlights bystanders and misses pins in a cycle
- where: apps/theme-editor/src/PinRepair.tsx:82 (PinRepair)
- scenario: A draft contains a → {b} and b → {a}. The engine names both tokens in its reference-cycle error, but the repair screen highlights neither because it ignores references to existing pins and never checks the owning token. With two pins referencing the same missing token, both rows are instead highlighted even when the engine explicitly names only one as the failing owner. Use the named owner or cycle members when the diagnostic identifies them.
- evidence: read
- severity: low
- fix:
- size: function
- cause: suspect detection uses only missing-reference text
- confidence: sure

## Pin repair writes number text as a string for a typed number alias
- where: apps/theme-editor/src/PinRepair.tsx:20 (edit)
- scenario: Repair a number pin declared as { value: "{missing}", type: "number" } by replacing the dangling reference with 4. The repair writes a string value because the previous value was a string. The regular token editor uses tokenValueFromText and writes a number for this typed edit.
- evidence: read
- severity: low
- fix:
- size: line
- cause: scalar repair ignores the declared token type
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
