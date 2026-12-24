## A pending image upload can write a kind the picker no longer offers
- where: packages/ui/src/components/PatternPicker/PatternPicker.tsx:172 (PatternPicker)
- scenario: Start an upload in a paint editor that offers image, then remove image from its kinds while the read is pending. The upload control disappears, but resolving the read still commits an image. The updated restriction should apply to pending picks too.
- evidence: read
- severity: medium
- size: function
- cause: upload completion ignores the current kind restriction
- confidence: sure

## Changing the subject from a numeric ID to the same string ID keeps the previous upload alive
- where: packages/ui/src/components/PaintInput/PaintInput.tsx:326 (PaintBody)
- scenario: Start uploading an image with subject 1, then point the editor at subject "1" with a different pattern paint. The kind memory resets because the subjects differ, but the picker keeps the same React key and the upload can apply to the new subject.
- evidence: read
- severity: medium
- size: line
- cause: picker key erases the type of the subject identifier
- confidence: sure

## Recoloring a valid CSS solid starts from truncated text
- where: packages/ui/src/components/PaintInput/PaintInput.tsx:29 (solidHex8)
- scenario: Open a solid with color "rebeccapurple" or "rgb(40 80 120)". The paint renderer and closed preview accept CSS colors, but toHex8 leaves those strings alone and solidHex8 slices them to seven characters before passing them to ColorField. The editor should start from the rendered color and its effective opacity.
- evidence: read
- severity: medium
- size: function
- cause: unconditional hex slicing after pass-through normalization
- confidence: sure

## Recoloring a nearly opaque solid can silently make it fully opaque
- where: packages/ui/src/components/PaintInput/PaintInput.tsx:43 (solidFromField)
- scenario: Edit the RGB of a solid with opacity 0.999 while leaving alpha alone. The swatch encodes that opacity as ff, and solid(color) omits the opacity property for ff. The early return skips the check that preserves the original exact alpha, and commits full opacity.
- evidence: read
- severity: low
- size: line
- cause: missing-opacity branch precedes prior-alpha preservation
- confidence: sure

## Image previews remain opaque when image paint opacity is lowered
- where: packages/ui/src/components/PaintInput/paintSwatch.ts:26 (paintSwatchStyle)
- scenario: Upload a photo as a repeating paint and lower the paint opacity to 25%. The closed PaintField and inherited swatch still show the full-strength photo, obscuring the checker. The image path in paintPreviewCss builds a URL layer without incorporating opacity.
- evidence: read
- severity: medium
- size: function
- cause: image preview layer bypasses paint alpha
- confidence: sure

## A temporarily held PageTabs press can still turn into a reorder
- where: packages/ui/src/components/PageTabs/usePageTabs.tsx:103 (usePageTabs)
- scenario: Press a movable tab, apply a hold before the pointer crosses the drag threshold, lift the hold, then move and release over another page. The drag helper still owns the original press, but this hook records the hold only once draggedIds is non-null. The old press can now reorder despite the hold cutting into it.
- evidence: read
- severity: medium
- fix: packages/ui/src/useReorderDragList.ts
- size: function
- cause: hold invalidation tracks preview state instead of press lifetime
- confidence: sure

## A function cap update leaves the next Powerline segment using the previous profile
- where: packages/ui/src/components/Powerline/slot.ts:52 (usePowerlineSegment)
- scenario: Change a badge’s custom edge profile from a shallow wave to a deep wave with a React state toggle. The badge uses its new endCap during render while the next badge samples a stable function that still reads the previous profile. The layout effect updates that ref without notifying the following badge, so the two edges can remain mismatched until another render.
- evidence: read
- severity: medium
- size: design
- cause: cap geometry changes are published after render without invalidation
- confidence: likely

## A Powerline uses the wrong neighbor's cap in right-to-left layout
- where: packages/ui/src/components/Powerline/slot.ts:62 (usePowerlineSegment)
- scenario: Render the ClassicPrompt story under dir="rtl". The flex row starts at the right, but segments still use the preceding child's right edge on their own physical left. Those two edges face away from one another, leaving adjacent profiles mismatched.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Powerline/Powerline.module.css
- size: function
- cause: flex reading order and physical edge assignment disagree
- confidence: sure

## Y tick labels anchor to the wrong side in right-to-left documents
- where: packages/ui/src/components/Plot2D/PlotTicks.tsx:114 (labelPlace)
- scenario: Render the Ticks story in an RTL document with outside labels. Its y labels use x=-4 and text-anchor=end, which anchors the left side of RTL text. The labels then extend into the plot instead of into the space reserved to its left. Inside labels also lose the intended physical right alignment.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Plot2D/Plot2D.module.css
- size: function
- cause: physical axis placement uses direction-sensitive text anchors
- confidence: sure

## A structured PrefsBar cell can still show stale fields after a dotted-path edit
- where: packages/ui/src/components/PrefsBar/PrefsBar.tsx:129 (leafCell)
- scenario: Give the bar an object preference named stroke with a nested value { stroke: { width: 2 } }, then follow its documented onChange path API to add "stroke.width": 4 after editing width. A condition on stroke.width sees 4 through barReader, but the stroke cell still receives { width: 2 } through valueAt. The cell and conditions should both see the merged value.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PrefsBar/barValues.ts
- size: function
- cause: leaf rendering and condition evaluation use different value projections
- confidence: sure

## An image upload can survive a hold that interrupts the edit
- where: packages/ui/src/components/PatternPicker/PatternPicker.tsx:172 (PatternPicker)
- scenario: Start a slow image import, disable the picker while the read runs, then enable it before the read resolves. The callback gate refuses the result only while disabled. The completed upload commits after re-enabling even though the hold interrupted the edit.
- evidence: read
- severity: medium
- size: function
- cause: upload generation stays valid across a hold
- confidence: sure

## Large animated image uploads become still images
- where: packages/ui/src/components/PatternPicker/readImageFile.ts:76 (readImageFile)
- scenario: Pick a 1200px animated GIF or WebP using the image swatch. The file is accepted, but the resize branch draws a single frame into a canvas and saves a still image. The same animation under 1024px is returned intact. Resizing silently changes playback to a still.
- evidence: read
- severity: low
- size: function
- cause: raster resize flattens animated formats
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

<!-- done: 12 findings, files read: 46 -->
