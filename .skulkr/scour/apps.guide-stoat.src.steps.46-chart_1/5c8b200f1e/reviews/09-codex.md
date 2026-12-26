## Reapplying a Draw box operation can move the box into a different container
- where: apps/guide-stoat/src/steps/46-chart/BoxInsert.tsx:40 (BoxInsert commit)
- scenario: Draw a box in a group, then change the entered group before reapplying the last operation's parameters. The insert action passes the original destination as ends.parent, but BoxInsert resolves the destination from the current insertInto and drag origin. The reapplication should keep the original destination or refuse if that destination no longer accepts the insert.
- evidence: read
- severity: medium
- size: line
- cause: ignored pinned parent
- confidence: sure

## A straight drag creates a box with no area
- where: apps/guide-stoat/src/steps/46-chart/BoxInsert.tsx:36 (BoxInsert commit)
- scenario: Drag the Box tool horizontally along a ruler gridline and release. The drag crosses the gesture threshold, but its snapped bounds have zero height. BoxInsert adds a degenerate box and label, changes the selection, and records Draw box. The normal insert dep declines an empty area for a box.
- evidence: read
- severity: medium
- size: line
- cause: missing area check in custom insert
- confidence: sure

## The color slider reports its old color while previewing another one
- where: apps/guide-stoat/src/steps/46-chart/BoxColorSlider.tsx:31 (BoxColorSlider)
- scenario: Drag Start's color slider from blue to purple and hold it there. The scene override previews purple and the thumb moves to its index, but Slider carries the original thumb metadata through the drag and uses its valueText ahead of any derived text. Assistive technology still receives blue until commit.
- evidence: read
- severity: low
- size: function
- cause: spoken value bound to stored fill
- confidence: sure

## The frame readout counts offscreen nodes as painted
- where: apps/guide-stoat/src/steps/46-chart/FrameReadout.tsx:25 (FrameReadout)
- scenario: In the large document, enable the readout and turn off Skip what is off screen while viewing one page. The debug sink records origins for nodes submitted by the scene walk, including those wholly outside the canvas. The readout calls this the number of nodes painted in the frame even though many of those nodes cannot draw any visible pixels.
- evidence: read
- severity: medium
- size: design
- cause: origin records used as visible paint count
- confidence: sure

## New can leave the replacement document inside an entered group
- where: apps/guide-stoat/src/steps/46-chart/Stoat.tsx:238 (StoatEditor)
- scenario: Enter the opening group and choose New. The new document loads into the same scene with the same fixture group ID. The entered-group store is shared by scene identity and retains the ID when it still names a group, while the document callback only refits the view. The new document opens with restricted picking and new boxes can land in the group that was entered in the old document.
- evidence: read
- severity: medium
- size: line
- cause: entered group survives document replacement
- confidence: sure

## The Boxes list can select nodes outside the entered group
- where: apps/guide-stoat/src/steps/46-chart/SelectionList.tsx:83 (SelectionList)
- scenario: Enter the opening group, then click Start in the Boxes tab. Start is outside the group so canvas picking, marquee, and Select All exclude it. The list checks generic scene selectability only and selects it anyway, allowing selection commands to act outside the entered group. Shift-click can also range across rows outside the group.
- evidence: read
- severity: medium
- size: function
- cause: missing entered-group reachability in list selection
- confidence: sure

## A canceled stencil carry leaves a release listener after the palette unmounts
- where: apps/guide-stoat/src/steps/46-chart/StencilPalette.tsx:117 (StencilPalette)
- scenario: Press a stencil, cancel with Escape while keeping the pointer down, then leave the chapter with the keyboard. Escape removes the carry from the tracked set and opens a second session that the unmount cleanup never cancels. Releasing the pointer after navigation still arms a window-wide click suppressor from the removed palette.
- evidence: read
- severity: low
- size: function
- cause: untracked post-cancel pointer session
- confidence: sure

## A released stencil drag can suppress another pointer's click
- where: apps/guide-stoat/src/steps/46-chart/StencilPalette.tsx:110 (StencilPalette)
- scenario: On a touchscreen, hold the primary finger on a stencil for a tap, then drag and release a second finger before releasing the first. The second finger's drag arms a window-wide click suppressor. A non-primary touch need not generate a click, so the first finger's pending tap is swallowed if it finishes within the suppressor's 500 ms window. The two pointer sessions should leave each other's clicks alone.
- evidence: read
- severity: low
- size: function
- cause: click suppression shared across pointers
- confidence: likely

## The chart insertion helper throws on a locked destination
- where: apps/guide-stoat/src/steps/46-chart/chart.ts:87 (addChart)
- scenario: Call the exported Add chart recipe on the existing page after locking the boxes layer. The command's separate predicate can explain the lock, but the documented helper itself begins the batch and scene.add throws on the locked layer. The helper has a nullable result for an unavailable destination and should refuse the locked destination through the same path.
- evidence: read
- severity: low
- size: line
- cause: destination eligibility checked only by command
- confidence: sure

## Add chart can create a chart on a hidden page
- where: apps/guide-stoat/src/steps/46-chart/chart.ts:60 (canAddChart)
- scenario: Hide the current page in the Order tab while keeping its bounds in view, then choose Add chart. The page is still geometrically in view, and canAddChart checks existence and locks only. The command creates a chart the user cannot see, while the kit's normal insert rules refuse hidden destination parents.
- evidence: read
- severity: medium
- size: line
- cause: hidden destination omitted from command eligibility
- confidence: sure

## The frame readout keeps the prior canvas's count after detachment
- where: apps/guide-stoat/src/steps/46-chart/FrameReadout.tsx:22 (FrameReadout)
- scenario: After one canvas reports a frame, pass null while replacing that canvas, or attach a replacement that has yet to paint. The effect unsubscribes from the old canvas but leaves its count in state. The readout presents that count beside the current total instead of saying it is waiting for a frame.
- evidence: read
- severity: low
- size: line
- cause: frame count not tied to canvas identity
- confidence: sure

## Files read

apps/guide-stoat/src/steps/46-chart/BoxColorSlider.tsx
apps/guide-stoat/src/steps/46-chart/BoxInsert.tsx
apps/guide-stoat/src/steps/46-chart/FrameReadout.tsx
apps/guide-stoat/src/steps/46-chart/Inspector.tsx
apps/guide-stoat/src/steps/46-chart/Panels.tsx
apps/guide-stoat/src/steps/46-chart/SelectionList.tsx
apps/guide-stoat/src/steps/46-chart/StencilPalette.tsx
apps/guide-stoat/src/steps/46-chart/Stoat.css
apps/guide-stoat/src/steps/46-chart/Stoat.tsx
apps/guide-stoat/src/steps/46-chart/StylePanel.tsx
apps/guide-stoat/src/steps/46-chart/chart.ts
apps/guide-stoat/src/steps/46-chart/clipboard.ts
apps/guide-stoat/src/steps/46-chart/commands.ts
<!-- done: 11 findings, files read: 13 -->
