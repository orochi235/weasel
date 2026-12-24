## A pending image upload crosses a numeric-to-string subject change
- where: packages/ui/src/components/PaintInput/PaintInput.tsx:326 (PaintBody)
- scenario: Start an upload on pattern subject 1, then switch to pattern subject "1" before decoding finishes. The memory resets but both picker keys stringify to "1", so the old file commits through the new subject's callback instead of retiring.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PaintInput/PaintInput.tsx
- size: line
- cause: remount key erases subject type
- confidence: sure

## An image upload can write a kind that was removed while it decoded
- where: packages/ui/src/components/PatternPicker/PatternPicker.tsx:172 (upload)
- scenario: Pick a file while kinds includes image, then change kinds to hatch only before the read finishes. The upload control disappears but the pending read still writes an image, despite the current kind restriction.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PatternPicker/PatternPicker.tsx
- size: line
- cause: upload completion checks request identity but skips current kind eligibility
- confidence: sure

## A custom image extent can light an unselected size preset
- where: packages/ui/src/components/PatternPicker/PatternPicker.tsx:239 (PatternPicker)
- scenario: Edit an image paint with width 127.6 and height 80. The picker rounds its longest side to 128 and selects L. L is treated as the current selection, so choosing it cannot snap the extent to the actual 128-unit preset.
- evidence: read
- severity: low
- fix: packages/ui/src/components/PatternPicker/PatternPicker.tsx
- size: line
- cause: rounding before preset identity comparison
- confidence: sure

## Plot theme defaults shadow inherited plot-specific colors
- where: packages/ui/src/components/Plot2D/Plot2D.module.css:5 (root)
- scenario: Set --plot-bg and --plot-axis on a wrapper to customize its plots. Each plot declares the same variables locally and uses its stock colors instead of inheriting the supplied values.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Plot2D/Plot2D.module.css, packages/ui/src/components/Plot2D/PlotFrame.tsx
- size: function
- cause: defaults assigned on the consuming element
- confidence: sure

## Changing a custom powerline cap can leave its neighbor with the previous seam
- where: packages/ui/src/components/Powerline/slot.ts:52 (usePowerlineSegment)
- scenario: In a flush two-badge row, replace the first badge's custom profile with one that bends the other way. Its right edge reads the new function during render, while the next badge reads the previous function through the stand-in. The layout effect changes the ref without scheduling a render, so the two edges can remain mismatched until another render.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Powerline/slot.ts, packages/ui/src/components/Powerline/Powerline.tsx
- size: design
- cause: profile version changes after render without invalidating its consumer
- confidence: likely

## Dotted field overrides disagree with the parent value shown by PrefsBar
- where: packages/ui/src/components/PrefsBar/PrefsBar.tsx:129 (leafCell)
- scenario: Supply a compound leaf's initial value as a nested object and handle onChange by storing the edited field's dotted path alongside it, as the stories do for dotted updates. Conditions read a merged tree with the new field, but the leaf's control gets the original object from valueAt and can continue displaying the old field.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PrefsBar/PrefsBar.tsx, packages/ui/src/components/PrefsBar/barValues.ts
- size: function
- cause: separate raw and normalized value readers
- confidence: sure

## Dotted updates under a list turn the list into a plain object for condition reads
- where: packages/ui/src/components/PrefsBar/barValues.ts:32 (nestedValues)
- scenario: Supply a nested list at a preference path and store an edit to one row as a dotted override. Expanding the override spreads the list into an object with numeric keys. Conditions and the popover pane then receive an object where the declared list should still be an array with the edited row.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PrefsBar/barValues.ts
- size: function
- cause: object spread used for every container
- confidence: sure

## Files read

packages/ui/src/components/PageTabs/PageTabsAlong.tsx
packages/ui/src/components/PageTabs/RenameField.tsx
packages/ui/src/components/PageTabs/index.ts
packages/ui/src/components/PageTabs/usePageTabs.tsx
packages/ui/src/components/PaintField/PaintEditorPopover.tsx
packages/ui/src/components/PaintField/PaintField.module.css
packages/ui/src/components/PaintField/PaintField.stories.module.css
packages/ui/src/components/PaintField/PaintField.stories.tsx
packages/ui/src/components/PaintField/PaintField.tsx
packages/ui/src/components/PaintField/index.ts
packages/ui/src/components/PaintInput/PaintInput.module.css
packages/ui/src/components/PaintInput/PaintInput.stories.tsx
packages/ui/src/components/PaintInput/PaintInput.tsx
packages/ui/src/components/PaintInput/index.ts
packages/ui/src/components/PaintInput/paintKindEditor.tsx
packages/ui/src/components/PaintInput/paintSwatch.ts
packages/ui/src/components/PatternPicker/PatternPicker.module.css
packages/ui/src/components/PatternPicker/PatternPicker.stories.tsx
packages/ui/src/components/PatternPicker/PatternPicker.tsx
packages/ui/src/components/PatternPicker/index.ts
packages/ui/src/components/PatternPicker/readImageFile.ts
packages/ui/src/components/Plot2D/Plot2D.module.css
packages/ui/src/components/Plot2D/Plot2D.stories.tsx
packages/ui/src/components/Plot2D/Plot2D.tsx
packages/ui/src/components/Plot2D/PlotFrame.tsx
packages/ui/src/components/Plot2D/PlotTicks.tsx
packages/ui/src/components/Plot2D/geometry.ts
packages/ui/src/components/Plot2D/index.ts
packages/ui/src/components/Popover/Popover.module.css
packages/ui/src/components/Popover/Popover.stories.module.css
packages/ui/src/components/Popover/Popover.stories.tsx
packages/ui/src/components/Popover/Popover.tsx
packages/ui/src/components/Popover/PopoverDialog.tsx
packages/ui/src/components/Popover/index.ts
packages/ui/src/components/Powerline/Powerline.module.css
packages/ui/src/components/Powerline/Powerline.stories.tsx
packages/ui/src/components/Powerline/Powerline.tsx
packages/ui/src/components/Powerline/index.ts
packages/ui/src/components/Powerline/slot.ts
packages/ui/src/components/PrefsBar/PrefsBar.stories.module.css
packages/ui/src/components/PrefsBar/PrefsBar.stories.tsx
packages/ui/src/components/PrefsBar/PrefsBar.tsx
packages/ui/src/components/PrefsBar/barCells.tsx
packages/ui/src/components/PrefsBar/barNodes.tsx
packages/ui/src/components/PrefsBar/barValues.ts
packages/ui/src/components/PrefsBar/index.ts

<!-- done: 7 findings, files read: 46 -->
