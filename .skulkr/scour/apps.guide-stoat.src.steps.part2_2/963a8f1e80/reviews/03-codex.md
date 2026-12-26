## The Overview is wider than its sidebar at the minimum width

- where: apps/guide-stoat/src/steps/15-keys/Stoat.tsx:66 (StoatEditor)
- scenario: Drag the sidebar seam to its minimum on a wide frame → the sidebar is 200 CSS pixels wide while its Overview canvas still requires 240, so the right edge overflows and requires horizontal scrolling. The sidebar minimum should fit the Overview and its chrome.
- evidence: read
- severity: medium
- size: function
- cause: sidebar minimum below fixed canvas width
- confidence: sure

## The custom move applies the drag twice to selected descendants

- where: apps/guide-stoat/src/steps/15-keys/move.ts:18 (moveBoxesAction)
- scenario: Select the opening group and Work together using the Boxes list, switch to Boxes' own move, then drag the selected group → the group and Work each get the full pointer delta, so Work moves twice as far in world space as Done. Work should keep its position relative to the group.
- evidence: read
- severity: medium
- size: line
- cause: selected nodes are moved without reducing to subtree roots
- confidence: likely

## Drawing a box inside an entered group inserts it at the root

- where: apps/guide-stoat/src/steps/19-snapping/BoxInsert.tsx:29 (BoxInsert)
- scenario: Double-click the opening group to enter it, switch to Box, and draw inside the group → the new box and label stay behind when the group moves because the insert always uses a null parent. The chapter inherits the entered-group behavior described in Chapter 17.
- evidence: read
- severity: medium
- size: function
- cause: hard-coded root insert site
- confidence: sure

## Drawing on the locked boxes layer throws at commit

- where: apps/guide-stoat/src/steps/19-snapping/BoxInsert.tsx:25 (BoxInsert)
- scenario: Lock the boxes layer in Paint order, then draw with Box, or lock it before an in-flight draw releases → the custom insert tries to add a node to the locked layer and the scene throws. The dep should decline the insert and let the insert action restore the prior selection.
- evidence: read
- severity: medium
- size: line
- cause: missing layer lock check
- confidence: sure

## A pending connection can attach to a replacement document's box

- where: apps/guide-stoat/src/steps/19-snapping/connect.ts:62 (connectAction)
- scenario: Start dragging from Start while an Open is reading a file, then let the file replace the scene with another document containing the usual Start id before releasing over a box → the source resolver accepts the newly loaded Start. It should end the old drag without linking, as ruled for Chapter 18 in docs/unruled.md.
- evidence: read
- severity: medium
- size: function
- cause: source lookup checks id and role without checking incarnation
- confidence: likely

## Replaying a grouped box insert can move it out of its group

- where: apps/guide-stoat/src/steps/22-editing/BoxInsert.tsx:39 (BoxInsert)
- scenario: Draw a box inside an entered group, leave the group, then adjust the insert's stroke width in Last Operation while that insert is still current → the insert action supplies the original parent in ends.parent, but BoxInsert chooses the current insertion site, so the replacement lands at the root. Replay should update the box in the original group or decline if that site is unavailable.
- evidence: read
- severity: medium
- size: function
- cause: replay's pinned parent is discarded
- confidence: likely

## The dispatch log misses the gesture that activates the other canvas in production

- where: apps/guide-stoat/src/steps/17-presets/DispatchLog.tsx:79 (DispatchLog)
- scenario: In the production guide, start on the main canvas and select a box with the first click in Overview → the log only watches the active trace in a React effect, so the Overview trace can discard the activation click before that effect subscribes. Chapter 15 mounts a watcher inside each canvas to keep both recording before activation.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/17-presets/Stoat.tsx
- size: function
- cause: inactive canvas tracing starts after activation
- confidence: likely

## The snapping example loses dispatches recorded before a trace switch

- where: apps/guide-stoat/src/steps/19-snapping/Stoat.tsx:289 (StoatEditor)
- scenario: In development, click a box in Overview to switch active canvases → the reused Chapter 14 log initializes its cursor at the end of the newly active trace. A selection dispatch already recorded there is skipped, so the visible log can still show the previous canvas's last input.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/19-snapping/Stoat.tsx, apps/guide-stoat/src/steps/15-keys/DispatchLog.tsx
- size: line
- cause: reused log discards the new trace's buffered entries
- confidence: likely

## Files read

apps/guide-stoat/src/steps/15-keys/Stoat.css
apps/guide-stoat/src/steps/15-keys/Stoat.tsx
apps/guide-stoat/src/steps/15-keys/arrange.ts
apps/guide-stoat/src/steps/15-keys/commands.ts
apps/guide-stoat/src/steps/15-keys/file.ts
apps/guide-stoat/src/steps/15-keys/menus.ts
apps/guide-stoat/src/steps/15-keys/move.ts
apps/guide-stoat/src/steps/17-presets/BoxInsert.tsx
apps/guide-stoat/src/steps/17-presets/DispatchLog.tsx
apps/guide-stoat/src/steps/17-presets/Stoat.tsx
apps/guide-stoat/src/steps/17-presets/menus.ts
apps/guide-stoat/src/steps/17-presets/preset.ts
apps/guide-stoat/src/steps/17-presets/tools.ts
apps/guide-stoat/src/steps/19-snapping/BoxInsert.tsx
apps/guide-stoat/src/steps/19-snapping/Stoat.tsx
apps/guide-stoat/src/steps/19-snapping/centers.ts
apps/guide-stoat/src/steps/19-snapping/connect.ts
apps/guide-stoat/src/steps/19-snapping/drawBox.ts
apps/guide-stoat/src/steps/19-snapping/handle.ts
apps/guide-stoat/src/steps/19-snapping/preset.ts
apps/guide-stoat/src/steps/19-snapping/rulers.ts
apps/guide-stoat/src/steps/22-editing/BoxInsert.tsx
apps/guide-stoat/src/steps/22-editing/Preferences.tsx
apps/guide-stoat/src/steps/22-editing/Stoat.css

<!-- done: 8 findings, files read: 24 -->
