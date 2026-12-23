## A restricted gradient family can light a segment that cannot select any permitted member
- where: packages/ui/src/components/PaintInput/PaintInput.tsx:168 (PaintInput)
- scenario: Render a linear gradient with kinds restricted to radial and solid. The gradient family remains selected because active is derived from the current paint's registry family without considering the restriction. Selecting the gradient segment cannot seed the radial member because switchKind exits for the active family.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: active family ignores the offered members
- confidence: sure

## A numeric subject and its string form share a pending pattern upload
- where: packages/ui/src/components/PaintInput/PaintInput.tsx:326 (PaintBody)
- scenario: Start uploading a replacement for an image pattern on subject 7 and switch to a different image pattern on subject "7" before it resolves. The picker retains its React key and accepts the old read through its latest callback, replacing the second subject's paint.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: subject keys erase the subject's type
- confidence: sure

## A pending image upload can write a kind that is no longer offered
- where: packages/ui/src/components/PatternPicker/PatternPicker.tsx:172 (PatternPicker)
- scenario: Start a replacement upload while image is allowed. Before it completes, restrict kinds to tiles while keeping the picker mounted. The upload swatch disappears, but the read still commits an image despite the kinds contract.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: upload completion ignores current kind restrictions
- confidence: sure

## Plot2D's inert prop leaves focusable marks reachable
- where: packages/ui/src/components/Plot2D/Plot2D.tsx:175 (Plot2D)
- scenario: Set inert on a plot with tabIndex or a focusable SVG mark. The effect places an inert attribute on the SVG. HTML inert behavior applies to HTML elements, so the SVG and its marks remain reachable despite the prop's documented behavior.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: native HTML inert applied to an SVG element
- confidence: sure

## A changing custom cap leaves its neighbor's matching edge stale
- where: packages/ui/src/components/Powerline/slot.ts:52 (usePowerlineSegment)
- scenario: Update a badge's custom wave profile from a prop while maintaining its position. The badge renders its new right edge, while its neighbor receives the same stand-in and can draw the previous profile because the ref updates only after render. The update to the ref schedules no render of the neighbor.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Powerline/Powerline.tsx
- size: design
- cause: cap geometry is published through an untracked ref
- confidence: likely

## Clicks while editing is held can start a rename after the hold lifts
- where: packages/ui/src/components/PageTabs/usePageTabs.tsx:75 (usePageTabs)
- scenario: In a read-only strip with an onRename callback, click a tab to navigate, lift read-only, then single-click the same tab within the double-click interval. The earlier navigation press still qualifies and the new click opens a rename field.
- evidence: read
- severity: low
- fix:
- size: function
- cause: double-press tracking includes presses that cannot rename
- confidence: sure

## The solid editor truncates supported CSS colors
- where: packages/ui/src/components/PaintInput/PaintInput.tsx:30 (solidHex8)
- scenario: Open a paint produced by solid('rgb(255, 0, 0)'), a form explicitly exercised by the paint package's tests. toHex8 returns the CSS color unchanged and solidHex8 slices it to 'rgb(255'. withAlpha01 passes that broken string through, so the color editor receives an invalid color instead of red.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: CSS literals are sliced as normalized hex
- confidence: sure

## A selected tile previews the seed instead of its current design
- where: packages/ui/src/components/PatternPicker/PatternPicker.tsx:188 (PatternPicker)
- scenario: Open a hatch with an explicit background or customized spacing. The highlighted hatch swatch renders seedTile for that kind, dropping the background and design parameters. Clicking the highlighted tile keeps the actual design, so its preview keeps disagreeing with the paint it represents.
- evidence: read
- severity: low
- fix:
- size: line
- cause: selected preview uses the default tile spec
- confidence: sure

## A dotted field edit reaches conditions before it reaches its object control
- where: packages/ui/src/components/PrefsBar/PrefsBar.tsx:129 (leafCell)
- scenario: Supply a nested object leaf such as stroke: { width: 2 } and apply a subsequent dotted edit by merging 'stroke.width': 4 into values, as the stories merge callback paths. The condition reader builds the merged tree and sees width 4, but leafCell reads the original exact stroke entry and passes width 2 back to the object editor.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PrefsBar/barValues.ts
- size: function
- cause: controls and conditions use different value projections
- confidence: sure

## Nesting a dotted edit into a list replaces the array with a record
- where: packages/ui/src/components/PrefsBar/barValues.ts:32 (nestedValues)
- scenario: Supply an array value such as stops: [{ offset: 0 }, { offset: 1 }] together with a dotted field update 'stops.0.offset': 0.25. Spreading the stops array into an object erases its array identity and length. The condition reader and nested group sources receive a record with numeric keys where the list schema expects an array.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: ancestor cloning always uses object spread
- confidence: sure

## Files read
packages/ui/src/components/PaintInput/paintKindEditor.tsx
packages/ui/src/components/PaintInput/PaintInput.module.css
packages/ui/src/components/PaintInput/paintSwatch.ts
packages/ui/src/components/PaintInput/index.ts
packages/ui/src/components/PaintInput/PaintInput.tsx
packages/ui/src/components/PaintInput/PaintInput.stories.tsx
packages/ui/src/components/Popover/Popover.stories.module.css
packages/ui/src/components/Popover/index.ts
packages/ui/src/components/Popover/PopoverDialog.tsx
packages/ui/src/components/Popover/Popover.module.css
packages/ui/src/components/Popover/Popover.stories.tsx
packages/ui/src/components/Popover/Popover.tsx
packages/ui/src/components/PatternPicker/index.ts
packages/ui/src/components/PatternPicker/readImageFile.ts
packages/ui/src/components/PatternPicker/PatternPicker.module.css
packages/ui/src/components/PatternPicker/PatternPicker.tsx
packages/ui/src/components/PatternPicker/PatternPicker.stories.tsx
packages/ui/src/components/Plot2D/Plot2D.tsx
packages/ui/src/components/Plot2D/geometry.ts
packages/ui/src/components/Plot2D/Plot2D.stories.tsx
packages/ui/src/components/Plot2D/PlotFrame.tsx
packages/ui/src/components/Plot2D/PlotTicks.tsx
packages/ui/src/components/Plot2D/Plot2D.module.css
packages/ui/src/components/Plot2D/index.ts
packages/ui/src/components/PaintField/PaintField.tsx
packages/ui/src/components/PaintField/index.ts
packages/ui/src/components/PaintField/PaintField.stories.module.css
packages/ui/src/components/PaintField/PaintEditorPopover.tsx
packages/ui/src/components/PaintField/PaintField.stories.tsx
packages/ui/src/components/PaintField/PaintField.module.css
packages/ui/src/components/PageTabs/usePageTabs.tsx
packages/ui/src/components/PageTabs/PageTabsAlong.tsx
packages/ui/src/components/PageTabs/index.ts
packages/ui/src/components/PageTabs/RenameField.tsx
packages/ui/src/components/Powerline/Powerline.tsx
packages/ui/src/components/Powerline/Powerline.module.css
packages/ui/src/components/Powerline/index.ts
packages/ui/src/components/Powerline/slot.ts
packages/ui/src/components/Powerline/Powerline.stories.tsx
packages/ui/src/components/PrefsBar/PrefsBar.stories.module.css
packages/ui/src/components/PrefsBar/index.ts
packages/ui/src/components/PrefsBar/barCells.tsx
packages/ui/src/components/PrefsBar/PrefsBar.tsx
packages/ui/src/components/PrefsBar/barNodes.tsx
packages/ui/src/components/PrefsBar/barValues.ts
packages/ui/src/components/PrefsBar/PrefsBar.stories.tsx
<!-- done: 10 findings, files read: 46 -->
