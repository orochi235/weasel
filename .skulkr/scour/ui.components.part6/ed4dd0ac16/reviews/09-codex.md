## Switching from numeric subject 1 to string subject "1" can apply the old subject's image
- where: packages/ui/src/components/PaintInput/PaintInput.tsx:326 (PaintBody)
- scenario: Start an image import on subject 1, then point the editor at subject "1" before the image finishes reading. The paint memory resets for the new subject, but the picker key is still "1", so the same picker can finish the old import against the new subject.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: stringified subject key conflates numbers and strings
- confidence: sure

## An in-flight upload can write an image after the allowed kinds exclude it
- where: packages/ui/src/components/PatternPicker/PatternPicker.tsx:172 (PatternPicker)
- scenario: Start reading a large image with the upload swatch enabled, then change kinds to hatch and dots while the picker remains mounted. The upload swatch disappears, but the pending read still invokes onChange with an image paint that the updated restriction excludes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: upload completion ignores current kind restrictions
- confidence: sure

## Inside and outside y tick labels align in the wrong direction in RTL
- where: packages/ui/src/components/Plot2D/PlotTicks.tsx:115 (labelPlace)
- scenario: Render a plot with outside y labels in a Hebrew UI with dir="rtl". The physical left edge remains x=0, but SVG text-anchor="end" extends text to the right of x=-gap under RTL, so ordinary numeric labels overlap the plot. Inside labels likewise extend right from the position calculated as their right edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: logical text anchors used with physical left-edge coordinates
- confidence: sure

## A changed custom edge leaves the next Powerline segment shaped from the previous profile
- where: packages/ui/src/components/Powerline/slot.ts:52 (usePowerlineSegment)
- scenario: Render adjacent badges with gap={0}, with the first badge's function endCap derived from state. Change the state so the function produces a different profile. The first badge renders with the new cap while the second evaluates its left edge through the stand-in before the layout effect updates the ref. The stable reported identity schedules no corrective render, so the shared edge stays mismatched until another render.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: stable profile wrapper reads previous commit during render
- confidence: sure

## PrefsBar nesting turns a list into an object when a dotted entry overrides a list item
- where: packages/ui/src/components/PrefsBar/barValues.ts:32 (nestedValues)
- scenario: Supply values containing items: ['red', 'blue'] and 'items.0': 'green', such as a host that applies a dotted write to a value initially stored as an array. The condition and source reader see an object with keys 0 and 1 because nesting spreads the array into an object. The list cell still reads the original array from valueAt, so it does not show the edit either.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PrefsBar/PrefsBar.tsx
- size: function
- cause: array shape lost while merging overrides and cell reads unmerged parent
- confidence: sure

## A press made while PageTabs is read-only can start a rename after the hold lifts
- where: packages/ui/src/components/PageTabs/usePageTabs.tsx:75 (usePageTabs)
- scenario: Press a tab while the strip is read-only. Navigation is allowed, and a host can lift the hold when that press selects an editable page. Click the same spot again within the double-press interval. The first press was recorded even though renaming was unavailable then, so one editable press opens the rename field.
- evidence: read
- severity: low
- fix:
- size: line
- cause: rename press history records presses while held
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

<!-- done: 6 findings, files read: 46 -->
