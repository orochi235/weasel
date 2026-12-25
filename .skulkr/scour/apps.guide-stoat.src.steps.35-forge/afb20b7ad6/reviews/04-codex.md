## Add box still targets a locked lane
- where: apps/guide-stoat/src/steps/35-forge/edits.ts:32 (canAddBox)
- scenario: Lock the opening lane in Paint order while it has free slots, then press B. The command checks only capacity and calls scene.add under the locked lane. It should refuse the edit as Move group does for a locked group.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: missing effective lock check
- confidence: likely

## A connection can snap to a box the drop picker cannot reach
- where: apps/guide-stoat/src/steps/35-forge/centers.ts:18 (BOX_CENTERS.collect)
- scenario: Lock a target box in Paint order and drag a connection handle within reach of its center. The snap source offers the locked box and marks its center, but nodeAtPoint uses a picker that excludes locked nodes, so releasing over that mark does not connect to it.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/35-forge/connect.ts
- size: function
- cause: snap and drop use different eligibility checks
- confidence: sure

## An overlapping pair can create a link with no visible line or selectable path
- where: apps/guide-stoat/src/steps/35-forge/connect.ts:88 (connectAction)
- scenario: Move two boxes so one center is inside the other's bounds while one edge remains exposed. Drag a handle and release over the other box's exposed area. Connect writes a history entry and link node, but linkPath and linkPose return null for this pair. The drop should decline or produce visible geometry.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/35-forge/link.ts
- size: function
- cause: drop acceptance ignores whether link geometry exists
- confidence: sure

## The Start color slider remains editable after Start is deleted
- where: apps/guide-stoat/src/steps/35-forge/toolbars.tsx:90 (HistoryBar)
- scenario: Delete Start or its page, then use the Start's color slider. It still presents the blue stop and accepts input even though setBoxColor returns without making any edit. It should indicate that its target is absent.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: absent target collapsed into first color stop
- confidence: sure

## Open can overwrite a newer document after the selected file finishes reading
- where: apps/guide-stoat/src/steps/35-forge/file.ts:35 (openFromFile)
- scenario: Select a large Stoat file, then use New after the picker closes while the file text is still being read. The pending Open eventually loads into the same scene and replaces the new document and its history. The newer document operation should supersede the earlier read.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/35-forge/commands.ts
- size: function
- cause: asynchronous load lacks a document operation guard
- confidence: sure

## Toggling rulers off also turns off existing guide targets
- where: apps/guide-stoat/src/steps/35-forge/Stoat.tsx:180 (StoatEditor)
- scenario: Show rulers, drag out a guide, leave Snap enabled, then use Show rulers again. This removes the entire preset, making the guide disappear and cease snapping until the rulers are shown again. The preference describes ruler visibility, and the guide store still holds the guide.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/35-forge/rulers.ts
- size: function
- cause: ruler visibility gates the guide layer and snap source
- confidence: sure

## Resizing a box leaves its label laid out at the original size
- where: apps/guide-stoat/src/steps/35-forge/document.ts:47 (label)
- scenario: Widen Start with its resize handle. The resize writes the box pose, while its label is a separate mark whose own 120-by-80 text layout stays fixed. Its text remains near the old center instead of staying centered and wrapping in the resized box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/35-forge/BoxInsert.tsx, apps/guide-stoat/src/steps/35-forge/edits.ts
- size: design
- cause: label pose copies the initial dimensions once
- confidence: likely

## Files read
apps/guide-stoat/src/steps/35-forge/ActionButton.tsx
apps/guide-stoat/src/steps/35-forge/BoxInsert.tsx
apps/guide-stoat/src/steps/35-forge/CommandDialogs.tsx
apps/guide-stoat/src/steps/35-forge/DispatchLog.tsx
apps/guide-stoat/src/steps/35-forge/GridField.tsx
apps/guide-stoat/src/steps/35-forge/HistoryPanel.tsx
apps/guide-stoat/src/steps/35-forge/Inspector.css
apps/guide-stoat/src/steps/35-forge/Inspector.stories.css
apps/guide-stoat/src/steps/35-forge/Inspector.stories.tsx
apps/guide-stoat/src/steps/35-forge/Inspector.tsx
apps/guide-stoat/src/steps/35-forge/Panels.tsx
apps/guide-stoat/src/steps/35-forge/SelectionList.tsx
apps/guide-stoat/src/steps/35-forge/StencilPalette.tsx
apps/guide-stoat/src/steps/35-forge/Stoat.css
apps/guide-stoat/src/steps/35-forge/Stoat.tsx
apps/guide-stoat/src/steps/35-forge/StylePanel.tsx
apps/guide-stoat/src/steps/35-forge/TreePanel.tsx
apps/guide-stoat/src/steps/35-forge/arrange.ts
apps/guide-stoat/src/steps/35-forge/centers.ts
apps/guide-stoat/src/steps/35-forge/clipboard.ts
apps/guide-stoat/src/steps/35-forge/commands.ts
apps/guide-stoat/src/steps/35-forge/connect.ts
apps/guide-stoat/src/steps/35-forge/cursors.ts
apps/guide-stoat/src/steps/35-forge/document.ts
apps/guide-stoat/src/steps/35-forge/drawBox.ts
apps/guide-stoat/src/steps/35-forge/edits.ts
apps/guide-stoat/src/steps/35-forge/file.ts
apps/guide-stoat/src/steps/35-forge/fonts.ts
apps/guide-stoat/src/steps/35-forge/handle.ts
apps/guide-stoat/src/steps/35-forge/icons.ts
apps/guide-stoat/src/steps/35-forge/label.ts
apps/guide-stoat/src/steps/35-forge/lane.ts
apps/guide-stoat/src/steps/35-forge/link.ts
apps/guide-stoat/src/steps/35-forge/menus.ts
apps/guide-stoat/src/steps/35-forge/paint.ts
apps/guide-stoat/src/steps/35-forge/prefs.ts
apps/guide-stoat/src/steps/35-forge/preset.ts
apps/guide-stoat/src/steps/35-forge/properties.ts
apps/guide-stoat/src/steps/35-forge/rulers.ts
apps/guide-stoat/src/steps/35-forge/shell.ts
apps/guide-stoat/src/steps/35-forge/stencilDrop.ts
apps/guide-stoat/src/steps/35-forge/stencilHandler.ts
apps/guide-stoat/src/steps/35-forge/stencils.ts
apps/guide-stoat/src/steps/35-forge/theme.ts
apps/guide-stoat/src/steps/35-forge/toolbars.tsx
apps/guide-stoat/src/steps/35-forge/tools.ts

<!-- done: 7 findings, files read: 46 -->
