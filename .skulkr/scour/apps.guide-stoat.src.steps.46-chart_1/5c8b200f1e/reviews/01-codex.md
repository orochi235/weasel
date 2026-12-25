## Drawing a box inside an entered group inserts it outside the group
- where: apps/guide-stoat/src/steps/46-chart/BoxInsert.tsx:31 (BoxInsert)
- scenario: Enter a group on a page and draw with the Box tool. The insert session resolves the entered group through insertInto and canDropInto, but BoxInsert recomputes the site using only the start point. The box becomes a direct child of the page rather than a child of the entered group, so it does not move with that group.
- evidence: read
- severity: medium
- size: function
- cause: custom commit drops the active insertion context
- confidence: sure

## Add chart runs on a locked destination and throws
- where: apps/guide-stoat/src/steps/46-chart/commands.ts:71 (useCommands)
- scenario: In Paint order, lock the boxes layer or the current page, then invoke Edit → Add chart. The command is enabled whenever a page is shown. Its first scene.add then throws because the destination layer or parent is locked. The command should refuse with a reason before attempting insertion.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/chart.ts
- size: function
- cause: chart enablement checks page presence only
- confidence: sure

## The overview can resize a box below the main canvas's minimum
- where: apps/guide-stoat/src/steps/46-chart/Stoat.tsx:314 (StoatEditor)
- scenario: With the Select tool, drag the same box's resize handle inward on each canvas. The main canvas clamps the box to 60 by 40 world units. The overview shares the tool and writes the same scene but omits DRAG_OPTIONS, so it can commit a smaller box that the main canvas would refuse to produce.
- evidence: read
- severity: medium
- size: line
- cause: resize policy supplied to only one canvas
- confidence: sure

## Add box runs when the lane is locked
- where: apps/guide-stoat/src/steps/46-chart/Stoat.tsx:185 (StoatEditor)
- scenario: Lock the initial Lane in Paint order, leave one of its slots free, and press B. The action enables through canAddBox because it only checks lane existence and capacity, and addBox attempts scene.add under the locked lane. The scene throws. A locked lane should disable the action with a reason.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/edits.ts
- size: line
- cause: Add box enablement omits destination lock
- confidence: sure

## Add chart uses the page's document id as its scene node id
- where: apps/guide-stoat/src/steps/46-chart/chart.ts:68 (addChart)
- scenario: Open a valid document whose page was created with an id already occupied by a content node, a case exercised by packages/core/src/core/pages/pageNodes.test.ts. Navigate to that page and choose Add chart. The page's PlacedPage retains its document id, so plotSpecs parents the chart to the content node using the page-local coordinates. The chart should be under the actual page node.
- evidence: read
- severity: low
- size: function
- cause: page id and page node id conflated
- confidence: sure

## Chart insertion and single-page export target a page outside the view
- where: apps/guide-stoat/src/steps/46-chart/commands.ts:62 (useCommands)
- scenario: Zoom in and pan entirely onto the pasteboard, then choose Add chart or Page as PNG/SVG. usePages reports current as null, but shown falls back to a previously visited page or the first page. The actions stay enabled and write to or export that offscreen page even though their eligibility and descriptions refer to the page in view.
- evidence: read
- severity: medium
- size: function
- cause: remembered page used for commands requiring a visible page
- confidence: sure

## Ending one stencil carry removes another pointer's ghost
- where: apps/guide-stoat/src/steps/46-chart/StencilPalette.tsx:86 (StencilPalette)
- scenario: Drag stencils with two fingers on the touch-enabled palette. Move the second finger last so its ghost is visible, then lift the first finger. The first carry clears the single ghost state while the second carry remains live and can still drop. The active second carry's ghost should remain visible.
- evidence: read
- severity: low
- size: function
- cause: all pointer sessions unconditionally clear shared ghost state
- confidence: sure

## Hiding a page in Paint order leaves its paper visible
- where: apps/guide-stoat/src/steps/46-chart/TreePanel.tsx:66 (TreePanel)
- scenario: Uncheck an initial page's visibility in Paint order or Alt-click a page to solo it. The tree toggle marks the other page hidden and stops its scene content painting, but Stoat's independent Paper layer still draws its white rectangle from the unfiltered placed pages. The hidden page should disappear from the canvas as a whole or its toggle should explicitly apply only to content.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/46-chart/Stoat.tsx
- size: function
- cause: separate paper layer ignores effective page visibility
- confidence: sure

## The paste status applies the first omission's reason to every omitted node
- where: apps/guide-stoat/src/steps/46-chart/clipboard.ts:18 (omissionNote)
- scenario: Paste a snapshot containing a link omitted for a missing dependency and a child omitted because its container was skipped. The status reports the total followed by the first reason, making it appear that both nodes were skipped for that reason. It should report the distinct causes or identify the reason as applying to the first omission.
- evidence: read
- severity: low
- size: function
- cause: total count paired with a single entry's reason
- confidence: sure

## Files read

apps/guide-stoat/src/steps/46-chart/ActionButton.tsx
apps/guide-stoat/src/steps/46-chart/BoxInsert.tsx
apps/guide-stoat/src/steps/46-chart/CommandDialogs.tsx
apps/guide-stoat/src/steps/46-chart/DispatchLog.tsx
apps/guide-stoat/src/steps/46-chart/FrameReadout.tsx
apps/guide-stoat/src/steps/46-chart/GridField.tsx
apps/guide-stoat/src/steps/46-chart/HistoryPanel.tsx
apps/guide-stoat/src/steps/46-chart/Inspector.css
apps/guide-stoat/src/steps/46-chart/Inspector.tsx
apps/guide-stoat/src/steps/46-chart/Panels.tsx
apps/guide-stoat/src/steps/46-chart/SelectionList.tsx
apps/guide-stoat/src/steps/46-chart/StencilPalette.tsx
apps/guide-stoat/src/steps/46-chart/Stoat.css
apps/guide-stoat/src/steps/46-chart/Stoat.tsx
apps/guide-stoat/src/steps/46-chart/StylePanel.tsx
apps/guide-stoat/src/steps/46-chart/TreePanel.tsx
apps/guide-stoat/src/steps/46-chart/arrange.ts
apps/guide-stoat/src/steps/46-chart/centers.ts
apps/guide-stoat/src/steps/46-chart/chart.ts
apps/guide-stoat/src/steps/46-chart/clipboard.ts
apps/guide-stoat/src/steps/46-chart/commands.ts

<!-- done: 9 findings, files read: 21 -->
