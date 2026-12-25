## Drawing a box inside an entered group puts it outside the group
- where: apps/guide-stoat/src/steps/36-large/BoxInsert.tsx:31 (BoxInsert)
- scenario: Enter the opening group and draw a box in it. The insert session uses the entered group for its parent, but the custom commit resolves only the drag point and adds the box directly to the page. Moving the group leaves the new box behind.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: commit omits the insertInto dependency
- confidence: sure

## Move group and Turn group can edit a different kind of object
- where: apps/guide-stoat/src/steps/36-large/commands.ts:69 (canPoseGroup)
- scenario: Open another editor's scene document with an unlocked mark whose ID is group. Both commands enable and change the mark's pose even though the opening group is absent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: existence check without a kind check
- confidence: sure

## Opening a file can overwrite a document created while it was being read
- where: apps/guide-stoat/src/steps/36-large/file.ts:35 (openFromFile)
- scenario: Choose a large saved file, then invoke New or Open large document while the asynchronous file read is pending. When that read resolves it replaces the newer document, clears its history, and refits the view.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/commands.ts
- size: function
- cause: asynchronous load has no supersession check
- confidence: sure

## A valid scene document can load incompatible data into Boxes
- where: apps/guide-stoat/src/steps/36-large/file.ts:35 (openFromFile)
- scenario: Open a scene document from another consumer with a boxes-layer mark whose data is a string. The generic decoder checks the snapshot structure, then casts the payload to StoatData. The Boxes tab applies the in operator to that string in isPicture and throws. The file should be rejected before replacing the current document.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing application-level document validation
- confidence: sure

## The overview cannot fit the generated large document
- where: apps/guide-stoat/src/steps/36-large/Stoat.tsx:233 (StoatEditor)
- scenario: Choose Open large document. A single page is 4,816 world units wide and therefore still 481.6 CSS pixels wide at the fit helper's default 10% minimum. The entire run cannot fit the 240-pixel overview, which clips even the width of one page.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: overview fit uses the default zoom floor
- confidence: sure

## Add box enables for a locked lane and throws when used
- where: apps/guide-stoat/src/steps/36-large/edits.ts:32 (canAddBox)
- scenario: Lock the opening lane in Paint order with a free slot and press B or click Add box. The command remains enabled, but scene.add refuses to add under the locked parent.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: eligibility only checks capacity
- confidence: sure

## The Start color slider attempts writes to a locked box
- where: apps/guide-stoat/src/steps/36-large/toolbars.tsx:95 (HistoryBar)
- scenario: Lock Start in Paint order and move the color slider. The slider still calls setBoxColor, whose scene.update throws on a locked node.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/edits.ts
- size: function
- cause: slider and write path omit lock eligibility
- confidence: sure

## The Start color slider stays enabled when the document has no Start box
- where: apps/guide-stoat/src/steps/36-large/toolbars.tsx:90 (HistoryBar)
- scenario: Open the generated large document or delete Start. The slider still reports the first swatch as Start's color and accepts input, though every write returns without changing the document.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing target is coerced to the first swatch
- confidence: sure

## Recolor silently fails when one box is locked
- where: apps/guide-stoat/src/steps/36-large/edits.ts:59 (recolor)
- scenario: Lock Work and invoke Recolor. The paint-order walk still includes Work and the batch attempts to write it. The lock guard refuses that write and the command does not surface the refusal, so the other boxes do not recolor either.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/commands.ts
- size: function
- cause: unconditional batch includes locked nodes
- confidence: sure

## A modified click on a connection handle has no binding
- where: apps/guide-stoat/src/steps/36-large/connect.ts:120 (connectContribution)
- scenario: Shift-click a connection handle without crossing the drag threshold. The handle exclusively claims the pointer, but the grab binding matches only an unmodified click. The press is dropped instead of absorbed by the grab action, with an unhandled-claim warning in development.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing modifiers on the click binding
- confidence: sure

## Sidebar resizing can push its controls outside the workspace
- where: apps/guide-stoat/src/steps/36-large/Stoat.css:72 (.stoat-side)
- scenario: In a 900-pixel-wide frame, drag the sidebar toward its allowed 480-pixel width. The main column needs 560 pixels for the canvas and the sidebar cannot shrink, so the sidebar extends beyond the workspace and controls toward its far edge require scrolling the containing page or are clipped by its frame.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/prefs.ts
- size: function
- cause: sidebar width is unconstrained by available workspace
- confidence: sure

## Last step can show an edit from the previous document
- where: apps/guide-stoat/src/steps/36-large/HistoryPanel.tsx:15 (HistoryPanel)
- scenario: Recolor and then choose New. The scene stays mounted and loadState replaces its history, but the panel's last-step state is only set by the step observer and still describes the old document's edit.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/36-large/Panels.tsx, apps/guide-stoat/src/steps/36-large/Stoat.tsx
- size: function
- cause: last-step state is keyed to scene identity rather than document identity
- confidence: likely

## Files read

apps/guide-stoat/src/steps/36-large/ActionButton.tsx
apps/guide-stoat/src/steps/36-large/BoxInsert.tsx
apps/guide-stoat/src/steps/36-large/CommandDialogs.tsx
apps/guide-stoat/src/steps/36-large/DispatchLog.tsx
apps/guide-stoat/src/steps/36-large/FrameReadout.tsx
apps/guide-stoat/src/steps/36-large/GridField.tsx
apps/guide-stoat/src/steps/36-large/HistoryPanel.tsx
apps/guide-stoat/src/steps/36-large/Inspector.css
apps/guide-stoat/src/steps/36-large/Inspector.tsx
apps/guide-stoat/src/steps/36-large/Panels.tsx
apps/guide-stoat/src/steps/36-large/SelectionList.tsx
apps/guide-stoat/src/steps/36-large/StencilPalette.tsx
apps/guide-stoat/src/steps/36-large/Stoat.css
apps/guide-stoat/src/steps/36-large/Stoat.tsx
apps/guide-stoat/src/steps/36-large/StylePanel.tsx
apps/guide-stoat/src/steps/36-large/TreePanel.tsx
apps/guide-stoat/src/steps/36-large/arrange.ts
apps/guide-stoat/src/steps/36-large/centers.ts
apps/guide-stoat/src/steps/36-large/clipboard.ts
apps/guide-stoat/src/steps/36-large/commands.ts
apps/guide-stoat/src/steps/36-large/connect.ts
apps/guide-stoat/src/steps/36-large/cursors.ts
apps/guide-stoat/src/steps/36-large/document.ts
apps/guide-stoat/src/steps/36-large/drawBox.ts
apps/guide-stoat/src/steps/36-large/edits.ts
apps/guide-stoat/src/steps/36-large/file.ts
apps/guide-stoat/src/steps/36-large/fonts.ts
apps/guide-stoat/src/steps/36-large/handle.ts
apps/guide-stoat/src/steps/36-large/icons.ts
apps/guide-stoat/src/steps/36-large/label.ts
apps/guide-stoat/src/steps/36-large/lane.ts
apps/guide-stoat/src/steps/36-large/large.ts
apps/guide-stoat/src/steps/36-large/link.ts
apps/guide-stoat/src/steps/36-large/menus.ts
apps/guide-stoat/src/steps/36-large/paint.ts
apps/guide-stoat/src/steps/36-large/prefs.ts
apps/guide-stoat/src/steps/36-large/preset.ts
apps/guide-stoat/src/steps/36-large/properties.ts
apps/guide-stoat/src/steps/36-large/rulers.ts
apps/guide-stoat/src/steps/36-large/shell.ts
apps/guide-stoat/src/steps/36-large/stencilDrop.ts
apps/guide-stoat/src/steps/36-large/stencilHandler.ts
apps/guide-stoat/src/steps/36-large/stencils.ts
apps/guide-stoat/src/steps/36-large/theme.ts
apps/guide-stoat/src/steps/36-large/toolbars.tsx
apps/guide-stoat/src/steps/36-large/tools.ts
<!-- done: 12 findings, files read: 46 -->
