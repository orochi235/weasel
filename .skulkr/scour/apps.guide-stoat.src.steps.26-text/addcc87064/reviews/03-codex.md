## The Start color slider reports blue for a gradient
- where: apps/guide-stoat/src/steps/26-text/Stoat.tsx:213 (StoatEditor)
- scenario: Recolor until the Done gradient reaches Start, or paint Start with a custom color. The slider thumb and its accessible value text report the first blue swatch even though Start has a different fill.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/26-text/Stoat.tsx
- size: function
- cause: missing swatch index coerced to zero
- confidence: sure

## Resizing through the overview bypasses the box minimum
- where: apps/guide-stoat/src/steps/26-text/Stoat.tsx:267 (StoatEditor)
- scenario: Use the overview's Select tool to resize a box below 60 by 40. The shared document receives the resize through a canvas missing the minimum-size behavior installed on the main canvas.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/26-text/Stoat.tsx
- size: line
- cause: resize behavior supplied to one canvas only
- confidence: sure

## The page name disappears beside a long box label
- where: apps/guide-stoat/src/steps/26-text/Stoat.css:160 (stoat-list-row)
- scenario: Give a box a long sentence as a label, or group several named boxes at the default sidebar width. The nowrap name span keeps its intrinsic minimum width and pushes the page span outside the ItemList label's clipped area. The row loses the page name that distinguishes boxes on different pages.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/26-text/Stoat.css
- size: line
- cause: flex label lacks a shrinkable minimum and local truncation
- confidence: sure

## Opening an earlier Stoat file silently loses editable labels
- where: apps/guide-stoat/src/steps/26-text/file.ts:28 (openFromFile)
- scenario: Open a file saved by chapter 11, whose label nodes store only role and text. The shared scene decoder accepts the envelope and the list still reads those names, but the labels lack the fill and style supplied by chapter 26, and cannot round-trip through the text UI as equivalent editable labels. The status reports success without validating or migrating the chapter's data.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/26-text/file.ts, apps/guide-stoat/src/steps/26-text/label.ts
- size: design
- cause: generic scene decoder assumed to validate application data
- confidence: likely

## The Start color slider edits a locked box
- where: apps/guide-stoat/src/steps/26-text/edits.ts:79 (setBoxColor)
- scenario: Lock Start or its layer in Paint order and move Start's color slider. The slider still writes the fill directly, while the kit's fill action refuses a locked target.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/26-text/edits.ts, apps/guide-stoat/src/steps/26-text/Stoat.tsx
- size: function
- cause: direct color edit omits effective lock check
- confidence: sure

## Recolor changes fills on locked boxes
- where: apps/guide-stoat/src/steps/26-text/edits.ts:59 (recolor)
- scenario: Lock Work in Paint order and choose Edit → Recolor. The rotation includes Work and directly replaces its fill even though the standard fill action refuses locked targets.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/26-text/edits.ts, apps/guide-stoat/src/steps/26-text/commands.ts
- size: function
- cause: recolor targets bypass effective lock checks
- confidence: sure

## Add box can create a child inside a locked lane
- where: apps/guide-stoat/src/steps/26-text/edits.ts:32 (canAddBox)
- scenario: Lock the lane in Paint order while it has room, then press Add box. The command remains enabled and inserts a child into the locked container.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/26-text/edits.ts
- size: function
- cause: eligibility checks capacity but omits effective lock
- confidence: likely

## Deleting an earlier box makes the next added box reuse a visible name
- where: apps/guide-stoat/src/steps/26-text/edits.ts:43 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, and add another box. Both remaining rows are named Box 2 on the same page because the command uses the count of surviving boxes as the next suffix.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/26-text/edits.ts
- size: function
- cause: live count used as a name allocator
- confidence: sure

## A modified click on a connection handle claims the press without a matching action
- where: apps/guide-stoat/src/steps/26-text/connect.ts:115 (connectContribution)
- scenario: Hold Ctrl to suspend snap or Shift to constrain, then press and release on a handle without dragging. The exclusive handle claims the pointer press, but its click binding only matches unmodified clicks. The claimed click is dropped, defeating the grab action's explicit purpose of handling such presses.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/26-text/connect.ts
- size: line
- cause: click binding omits modifiers accepted by the handle
- confidence: sure

## Files read

apps/guide-stoat/src/steps/26-text/ActionButton.tsx
apps/guide-stoat/src/steps/26-text/BoxInsert.tsx
apps/guide-stoat/src/steps/26-text/DispatchLog.tsx
apps/guide-stoat/src/steps/26-text/GridField.tsx
apps/guide-stoat/src/steps/26-text/HistoryPanel.tsx
apps/guide-stoat/src/steps/26-text/PageCaption.tsx
apps/guide-stoat/src/steps/26-text/Preferences.tsx
apps/guide-stoat/src/steps/26-text/SelectionList.tsx
apps/guide-stoat/src/steps/26-text/Stoat.css
apps/guide-stoat/src/steps/26-text/Stoat.tsx
apps/guide-stoat/src/steps/26-text/StylePanel.tsx
apps/guide-stoat/src/steps/26-text/TreePanel.tsx
apps/guide-stoat/src/steps/26-text/arrange.ts
apps/guide-stoat/src/steps/26-text/centers.ts
apps/guide-stoat/src/steps/26-text/commands.ts
apps/guide-stoat/src/steps/26-text/connect.ts
apps/guide-stoat/src/steps/26-text/document.ts
apps/guide-stoat/src/steps/26-text/drawBox.ts
apps/guide-stoat/src/steps/26-text/edits.ts
apps/guide-stoat/src/steps/26-text/file.ts
apps/guide-stoat/src/steps/26-text/fonts.ts
apps/guide-stoat/src/steps/26-text/handle.ts
apps/guide-stoat/src/steps/26-text/label.ts
apps/guide-stoat/src/steps/26-text/lane.ts
apps/guide-stoat/src/steps/26-text/link.ts
apps/guide-stoat/src/steps/26-text/menus.ts
apps/guide-stoat/src/steps/26-text/pages.ts
apps/guide-stoat/src/steps/26-text/paint.ts
apps/guide-stoat/src/steps/26-text/prefs.ts
apps/guide-stoat/src/steps/26-text/preset.ts
apps/guide-stoat/src/steps/26-text/properties.ts
apps/guide-stoat/src/steps/26-text/rulers.ts
apps/guide-stoat/src/steps/26-text/tools.ts

<!-- done: 9 findings, files read: 33 -->
