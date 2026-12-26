## Replaying a box insertion discards the original destination
- where: apps/guide-stoat/src/steps/46-chart/BoxInsert.tsx:40 (BoxInsert)
- scenario: Draw a box inside an entered group, leave the group with Escape, then change the label in the Draw box last-operation panel. The insert replay passes the original group as ends.parent, but BoxInsert resolves the destination from the current entered group and the old press coordinates. Adjusting the label can reparent the box to the page.
- evidence: read
- severity: medium
- size: line
- cause: pinned insert parent omitted from insertSite options
- confidence: sure

## The Paste button ignores the canvas's entered group
- where: apps/guide-stoat/src/steps/46-chart/clipboard.ts:35 (useStoatClipboard)
- scenario: Enter a group, copy one of its boxes, then click Paste. Stoat installs its clipboard above both canvases and reads insertInto from that parent registry. The entered-group source belongs to the active canvas's child registry, so the button pastes outside the entered group. The canvas's Cmd/Ctrl+V ingestion uses the canvas registry and lands inside it.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/Stoat.tsx
- size: design
- cause: clipboard landing reads a parent input scope
- confidence: sure

## Zoom in zooms out after wheel zoom passes 400%
- where: apps/guide-stoat/src/steps/46-chart/commands.ts:83 (useCommands)
- scenario: Wheel or pinch the main canvas to 500%, which the canvas's default 800% ceiling permits, then click Zoom in. The command multiplies the zoom by 1.25 and clamps the result to 400%, shrinking the page.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/Stoat.tsx
- size: line
- cause: different zoom ceilings for the command and canvas gestures
- confidence: sure

## Canceling a stencil carry leaves a pointer session alive after the palette unmounts
- where: apps/guide-stoat/src/steps/46-chart/StencilPalette.tsx:117 (StencilPalette)
- scenario: Press a stencil, press Escape while holding the pointer, then unmount the palette before releasing. The escape callback opens an uncaptured session whose handle is discarded. The unmount cleanup canceled only the original carry, so the follow-up still listens at document level and can arm click suppression after the palette is gone.
- evidence: read
- severity: low
- size: function
- cause: the escape follow-up session is outside cleanup ownership
- confidence: sure

## The overview overflows the sidebar at its minimum width
- where: apps/guide-stoat/src/steps/46-chart/Stoat.css:72 (.stoat-side)
- scenario: Use a browser with classic scrollbars and drag the sidebar to its 240 px minimum while History makes it scroll vertically. The scrollbar takes space from the declared width and leaves less than 240 px for the fixed-width overview. The overview's right edge then requires horizontal scrolling even though the minimum is defined as the width available to it.
- evidence: read
- severity: low
- size: line
- cause: sidebar width includes the scrollbar gutter
- confidence: sure

## Calling addChart directly throws on a locked destination
- where: apps/guide-stoat/src/steps/46-chart/chart.ts:74 (addChart)
- scenario: Use the guide's exported addChart helper with a page from placedPagesOf after locking the boxes layer via the Paint order tab. canAddChart reports the lock, but addChart only checks whether the page exists and sends its first node to scene.add, which throws on the layer lock. The chart insertion helper should decline the same destination as the command.
- evidence: read
- severity: low
- size: line
- cause: the mutation helper omits the destination's lock checks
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

<!-- done: 6 findings, files read: 13 -->
