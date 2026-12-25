## Navigating between hashes for the same route skips URL normalization
- where: apps/theme-editor/src/App.tsx:12 (App)
- scenario: Open the palette at #/palette and then follow a link to #palette or an unknown hash. The hash store observes the change, but both hashes resolve to palette, so the effect never replaces the new hash with #/palette as it does on initial load.
- evidence: read
- severity: low
- fix: apps/shared/hashRoute.ts
- size: function
- cause: normalization watches the resolved route instead of the raw hash
- confidence: sure

## Removing an earlier pin remounts every later pin's controls
- where: apps/theme-editor/src/AnchorList.tsx:41 (AnchorList)
- scenario: Edit a later anchor and remove an earlier one while working on the list. The surviving row's index changes its React key, so its controls lose DOM identity and any in-progress control state despite still representing the same anchor.
- evidence: read
- severity: low
- fix:
- size: function
- cause: row identity depends on array position
- confidence: sure

## The fixed constraints column crowds the palette preview off narrow screens
- where: apps/theme-editor/src/PaletteLab.module.css:12 (.layout)
- scenario: At a 320px viewport, the constraints column alone takes 320px before the column gap and outer padding. The preview track collapses to zero and its palette and export controls become inaccessible within the pane instead of reflowing below the constraints.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed two-column layout at every viewport width
- confidence: sure

## Recoloring an anchor bypasses the duplicate-color check
- where: apps/theme-editor/src/AnchorList.tsx:24 (AnchorList)
- scenario: Pin two distinct swatches and use the first anchor's picker to enter the second swatch's hex. The editor now holds two slots for the same displayed color, even though pinning that hex twice from SwatchPanel is blocked. The source swatch also stays pinned after a single unpin because the other anchor still has that color.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/SwatchPanel.tsx
- size: function
- cause: duplicate-color validation lives only on the add path
- confidence: sure

## The infeasible banner claims the preview is the closest attempt
- where: apps/theme-editor/src/PaletteLab.tsx:109 (PaletteLab)
- scenario: Keep a pin whose contrast is below the requested floor and leave several free slots. After the search fails, generate discards the candidates it evaluated and fills the slots with a fixed evenly spaced ring. The banner describes that ring as the closest attempt even though the engine never selects it by closeness. The same banner also attributes an excess of pins to the gates when the search was skipped entirely.
- evidence: read
- severity: low
- fix:
- size: line
- cause: one message overstates what the fallback and search establish
- confidence: sure

## Undo can merge two independent anchor edits into one step
- where: apps/theme-editor/src/PaletteLab.tsx:40 (PaletteLab)
- scenario: Click two different unpinned source swatches within 500 ms. Both additions go through setAnchors with the same coalescing key, so Undo removes both even though each click is an independent action. A slow color-picker drag that pauses longer than 500 ms can conversely create multiple steps for one edit.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/AnchorList.tsx, apps/theme-editor/src/SwatchPanel.tsx, apps/theme-editor/src/useLabHistory.ts
- size: design
- cause: one time-based coalescing key covers all anchor operations
- confidence: sure

## Token copy failures produce no feedback
- where: apps/theme-editor/src/PalettePreview.tsx:167 (PalettePreview)
- scenario: Click Copy as tokens in a browser that denies clipboard access. copyText resolves false and the interface silently leaves the clipboard untouched. After a recent successful copy of the same palette the button can even continue to say Copied while the new attempt fails.
- evidence: read
- severity: low
- fix:
- size: function
- cause: clipboard failure result is ignored
- confidence: sure

## Pin repair does not prioritize pins named by a reference cycle
- where: apps/theme-editor/src/PinRepair.tsx:82 (PinRepair)
- scenario: Open a non-deriving draft with many pins including a referring to b and b referring back to a. The engine names both in its reference-cycle error, but the suspect predicate excludes references to existing pins and never checks the row's own token. Neither cycle participant is marked or moved ahead of unrelated pins.
- evidence: read
- severity: low
- fix:
- size: function
- cause: suspect detection assumes the error names a missing target
- confidence: sure

## Typing a repair can dismiss the field before the replacement is complete
- where: apps/theme-editor/src/PinRepair.tsx:64 (PinField)
- scenario: With a color pin set to a dangling reference, backspace the closing brace to correct the reference. The intermediate string is no longer a whole-token reference, so it no longer triggers the dangling-reference error. The parent derives again and replaces the repair view before the user can finish typing the replacement.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/ThemeWorkbench.tsx
- size: design
- cause: intermediate text is published immediately to the derivation that controls field lifetime
- confidence: likely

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

<!-- done: 9 findings, files read: 9 -->
