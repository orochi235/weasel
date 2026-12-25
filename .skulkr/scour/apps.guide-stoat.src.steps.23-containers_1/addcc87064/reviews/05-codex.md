## The overview can resize boxes below the main canvas's minimum
- where: apps/guide-stoat/src/steps/23-containers/Stoat.tsx:268 (StoatEditor)
- scenario: Select a box and resize it from the overview. Both canvases edit the same node, but only the main canvas installs the 60-by-40 resize behavior. The overview can commit a size the main canvas would clamp.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/Stoat.tsx
- size: line
- cause: resize behavior passed to only one canvas
- confidence: sure

## The sidebar can be narrowed below its fixed-width overview
- where: apps/guide-stoat/src/steps/23-containers/Stoat.css:57 (.stoat-side)
- scenario: Drag the seam to its supported minimum of 200 CSS pixels. The overview canvas is still 240 pixels wide before any panel padding, so its right side overflows the sidebar and requires horizontal scrolling to see the purported whole-document overview.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/Stoat.tsx, apps/guide-stoat/src/steps/23-containers/prefs.ts
- size: function
- cause: fixed canvas width exceeds supported panel width
- confidence: sure

## The color slider reports a palette color for a gradient
- where: apps/guide-stoat/src/steps/23-containers/Stoat.tsx:214 (StoatEditor)
- scenario: Give Start a gradient using the Style panel. colorIndexOf returns -1, so the slider moves to the first swatch and reports its hex color as value text even though Start has a gradient. The control should expose that the current fill has no matching palette color.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/23-containers/Stoat.tsx
- size: line
- cause: unmatched color coerced to first swatch
- confidence: sure

## Moving the color slider for a locked Start box throws
- where: apps/guide-stoat/src/steps/23-containers/Stoat.tsx:215 (StoatEditor)
- scenario: Lock Start or the boxes layer in Paint order, then move the Start color slider with the pointer or keyboard. The slider still invokes setBoxColor, whose scene.update throws for a locked node. The control should refuse the edit before calling the setter.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/Stoat.tsx, apps/guide-stoat/src/steps/23-containers/edits.ts
- size: function
- cause: slider bypasses the lock admission check
- confidence: sure

## A drawn box's label loses centering when the box is resized
- where: apps/guide-stoat/src/steps/23-containers/BoxInsert.tsx:48 (BoxInsert)
- scenario: Draw a wide box, then shrink it with Select. The child label retains the original width and height, and the label painter centers text in that unchanged rectangle. Rect pose composition carries the box's frame but does not resize the child's rectangle, so a large enough shrink leaves the label outside the box instead of centered inside it.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/BoxInsert.tsx, apps/guide-stoat/src/steps/23-containers/drawBox.ts, apps/guide-stoat/src/steps/23-containers/document.ts
- size: design
- cause: label bounds captured at insertion
- confidence: sure

## Hiding a page leaves its paper and caption visible
- where: apps/guide-stoat/src/steps/23-containers/Stoat.tsx:109 (StoatEditor)
- scenario: Turn off Page 1 in Paint order. The scene hides its page content, but usePlacedPages still returns that page. Both paper layers keep drawing its white rectangle and the main canvas still shows its caption. The page's visibility toggle should hide these representations too.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/Stoat.tsx
- size: function
- cause: page chrome reads placement without scene visibility
- confidence: sure

## Files read

apps/guide-stoat/src/steps/23-containers/ActionButton.tsx
apps/guide-stoat/src/steps/23-containers/BoxInsert.tsx
apps/guide-stoat/src/steps/23-containers/DispatchLog.tsx
apps/guide-stoat/src/steps/23-containers/GridField.tsx
apps/guide-stoat/src/steps/23-containers/HistoryPanel.tsx
apps/guide-stoat/src/steps/23-containers/PageCaption.tsx
apps/guide-stoat/src/steps/23-containers/Preferences.tsx
apps/guide-stoat/src/steps/23-containers/SelectionList.tsx
apps/guide-stoat/src/steps/23-containers/Stoat.css
apps/guide-stoat/src/steps/23-containers/Stoat.tsx
apps/guide-stoat/src/steps/23-containers/StylePanel.tsx
apps/guide-stoat/src/steps/23-containers/TreePanel.tsx

<!-- done: 6 findings, files read: 12 -->
