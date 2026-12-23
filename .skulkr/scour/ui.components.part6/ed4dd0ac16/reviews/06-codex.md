## A pending image upload survives a change between numeric and string subject IDs
- where: packages/ui/src/components/PaintInput/PaintInput.tsx:326 (PaintBody)
- scenario: Start uploading on subject 7 and retarget to subject "7" with a pattern still selected. The kind memory resets because the subjects differ, but both picker keys are "7", so the upload can commit into the new subject.
- evidence: read
- severity: medium
- size: line
- cause: subject identity erased by string coercion
- confidence: sure

## Entering a hex color can silently change its alpha
- where: packages/ui/src/components/PaintInput/PaintInput.tsx:45 (solidFromField)
- scenario: Enter a color ending in 01 in the solid color field while editing an opaque solid. The new alpha is 1/255, but the field commits zero. Percent rounding is appropriate for the opacity slider and loses information for a directly entered hex color.
- evidence: read
- severity: low
- size: design
- cause: shared conversion rounds both slider and color edits
- confidence: likely

## The paint field cannot associate an open editor with the current selection
- where: packages/ui/src/components/PaintField/PaintEditorPopover.tsx:8 (PaintEditorPopoverProps)
- scenario: Keep a PaintField open while changing the selected object from one patterned object to another using a keyboard shortcut. The new target can receive the previous target's pending upload or remembered gradient because the popover excludes the subject prop and PaintField provides no way to forward it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PaintField/PaintEditorPopover.tsx, packages/ui/src/components/PaintField/PaintField.tsx
- size: design
- cause: missing subject forwarding
- confidence: sure

## A pending image upload can commit after the image kind is removed
- where: packages/ui/src/components/PatternPicker/PatternPicker.tsx:172 (PatternPicker)
- scenario: Start importing an image and change the allowed kinds to hatch and dots while loading. The upload button disappears, but the in-flight upload still commits an image, which the kind restriction disallows.
- evidence: read
- severity: medium
- size: function
- cause: upload completion ignores the current allowed kinds
- confidence: sure

## Resizing an animated image freezes it
- where: packages/ui/src/components/PatternPicker/readImageFile.ts:77 (readImageFile)
- scenario: Upload an animated GIF or WebP with a side over 1024 pixels. The stored image is a single canvas snapshot, while a smaller file retains the animation. The image upload accepts both files without indicating that it stripped frames from the larger one.
- evidence: read
- severity: low
- size: design
- cause: raster downscaling re-encodes one frame
- confidence: sure

## An inert plot still exposes its focusable SVG marks
- where: packages/ui/src/components/Plot2D/Plot2D.tsx:175 (Plot2D)
- scenario: Render a plot with a focusable SVG mark and toggle inert on. The attribute is written to the SVG root, but HTML inert processing applies to HTML elements. The SVG mark can remain in the tab order even though the prop promises to take it out of reach.
- evidence: read
- severity: medium
- size: design
- cause: inert attribute placed on an SVG element
- confidence: sure

## The next segment keeps its old edge when a custom profile changes
- where: packages/ui/src/components/Powerline/slot.ts:52 (usePowerlineSegment)
- scenario: A custom segment changes its cap from a function returning zero to one returning a chevron as local state changes. Its own right edge updates, but the stand-in's identity is unchanged and updating its ref triggers no neighbor render. The two edges stop matching until some unrelated update redraws the neighbor.
- evidence: read
- severity: medium
- size: function
- cause: profile changes hidden behind a stable ref callback
- confidence: sure

## A dotted object override can display a different value from what its condition reads
- where: packages/ui/src/components/PrefsBar/barValues.ts:9 (valueAt)
- scenario: Supply a parent object value such as `{ model: { style: { enabled: true } } }` and a flat override `'model.style.enabled': false`. An object editor reading model directly still gets enabled true, whereas a condition on model.style.enabled uses the merged tree and sees false.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PrefsBar/PrefsBar.tsx, packages/ui/src/components/PrefsBar/barValues.ts
- size: function
- cause: controls and conditions consume different value trees
- confidence: sure

## Resetting an alias can bypass the bar's disabled state
- where: packages/ui/src/components/PrefsBar/PrefsBar.tsx:71 (PrefsBar)
- scenario: A custom renderer resets the path of an alias that is disabled by its own enableIf. Reset planning follows the alias to its target path, while the disabled set records the alias at its bar path. The source sees the target path as enabled and can write through the disabled alias.
- evidence: read
- severity: medium
- size: function
- cause: reset checks a target path against surface-path holds
- confidence: likely

## Opening a rename field can recapture a page after renaming was disabled and reenabled
- where: packages/ui/src/components/PageTabs/usePageTabs.tsx:81 (usePageTabs)
- scenario: Click a tab while renaming is unavailable, enable renaming, and click the same tab within the double-click limits. The first click is retained in lastPress even though it could never participate in a rename at the time, so one click with renaming enabled opens the field.
- evidence: read
- severity: low
- size: function
- cause: double-press history survives rename availability changes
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
<!-- done: 10 findings, files read: 46 -->
67:  const selectedByPress = useRef<string | null>(null);
71:  const onPress = useCallback((id: string) => {
81:    if (selectedByPress.current !== id) onSelect(id);
82:    selectedByPress.current = null;
121:    selectedByPress.current = String(key);
158:    onPointerDownCapture: () => { selectedByPress.current = null; },
