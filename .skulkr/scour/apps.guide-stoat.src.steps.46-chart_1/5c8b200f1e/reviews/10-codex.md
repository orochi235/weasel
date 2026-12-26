## Drawing a box with a straight drag creates a zero-area node
- where: apps/guide-stoat/src/steps/46-chart/BoxInsert.tsx:35 (BoxInsert)
- scenario: With snapping off, drag the Box tool horizontally on a page past the drag threshold and release at the same height. The custom insert commits a zero-height box and label and changes selection and history. The kit insert rejects a rectangular gesture with no area, as the preview does. The previous selection should survive and the scene should gain no entry.
- evidence: read
- severity: medium
- size: line
- cause: missing drawable extent check in custom commit
- confidence: sure

## Box insertion ignores the container pinned by a replay
- where: apps/guide-stoat/src/steps/46-chart/BoxInsert.tsx:40 (BoxInsert)
- scenario: Draw inside an entered group and then leave the group before changing the draw's label or stroke width in Last Operation. The insert replay passes the original group as ends.parent, but BoxInsert checks the current entered group and page again. A parameter edit can move the box to the page instead of keeping the original parent.
- evidence: read
- severity: medium
- size: line
- cause: dropped InsertEnds.parent
- confidence: likely

## Stencil insertion attempts to write to a locked boxes layer
- where: apps/guide-stoat/src/steps/46-chart/BoxInsert.tsx:51 (BoxInsert)
- scenario: Lock the boxes layer from Paint order, then carry a stencil onto the canvas and release. The stencil carry action calls insert.commit directly and never checks the insert action's layer gate. BoxInsert hardcodes the locked layer in its insert ops, so the scene rejects the write by throwing. A locked layer should make the stencil insertion decline without an exception.
- evidence: read
- severity: medium
- size: line
- cause: custom insert commit assumes its caller checked layer locks
- confidence: sure

## Add chart from the overview uses the main canvas's page
- where: apps/guide-stoat/src/steps/46-chart/commands.ts:78 (useCommands)
- scenario: Keep page 1 in the main canvas and right-click an empty spot on page 2 in the overview. Its context menu offers Add chart, but the root command ignores where the menu opened and inserts at the center of page 1. The canvas that opened the menu and the point on page 2 should determine the target for that invocation.
- evidence: read
- severity: medium
- size: function
- cause: root command always uses the main view
- confidence: sure

## The workspace forces horizontal scrolling even when it could fit a smaller canvas
- where: apps/guide-stoat/src/steps/46-chart/Stoat.tsx:262 (StoatEditor)
- scenario: Open the chapter in an 800px-wide window at the default sidebar width. The fixed 560px canvas and 260px sidebar already exceed the viewport before padding and the seam. The chapter scroller hides part of the workspace to the right, and widening the sidebar pushes more of it out of view. The canvas should share the available width with the panels, with the panels stacking below when there is too little room.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/46-chart/Stoat.css, apps/guide-stoat/src/steps/46-chart/Panels.tsx
- size: design
- cause: fixed canvas size and unconstrained sidebar width
- confidence: sure

## New and Open leave guides from the previous document active
- where: apps/guide-stoat/src/steps/46-chart/Stoat.tsx:238 (StoatEditor)
- scenario: Drag a guide from a ruler and choose New or successfully open a different file. The guide belongs to the mounted ruler hook, so it keeps drawing and snapping in the replacement document, even with the rulers hidden. The preceding editor step clears the guide store on the same document transition.
- evidence: read
- severity: medium
- size: function
- cause: document replacement leaves the guide store intact
- confidence: sure

## Shift plus a navigation key moves list focus without extending selection
- where: apps/guide-stoat/src/steps/46-chart/SelectionList.tsx:68 (SelectionList)
- scenario: Select a row in the Boxes tab and press Shift+Down or Shift+End. This caller omits onSelectRange, so keyboard focus moves but the selected boxes do not change. Shift-click already extends selection through the scene's selection policy, and the preceding editor step supports both inputs.
- evidence: read
- severity: medium
- size: function
- cause: missing ItemList range callback
- confidence: sure

## The pointer session opened on Escape outlives the stencil palette
- where: apps/guide-stoat/src/steps/46-chart/StencilPalette.tsx:117 (StencilPalette)
- scenario: Hold a stencil with a pointer, press Escape, and switch chapters with the keyboard before releasing the pointer. The original carry is removed from live, but the replacement pointer session is never tracked there. The old palette's listeners survive unmount and its release handler can still arm a window-wide click suppressor on the new chapter.
- evidence: read
- severity: low
- size: function
- cause: replacement session missing from unmount cleanup
- confidence: sure

## The overview clips most pages of the built-in large document
- where: apps/guide-stoat/src/steps/46-chart/Stoat.tsx:231 (StoatEditor)
- scenario: Choose File → Open large document. Its ten pages are each more than 4,000 world units wide. The overview fits them with the default 10 percent minimum zoom. Even a single page at that scale is wider than the 240px overview, so the overview starts with most pages out of frame. The overview needs a fit and gesture zoom floor that can accommodate the whole run.
- evidence: read
- severity: medium
- size: function
- cause: overview fit uses the default editing zoom floor
- confidence: sure

## The dispatch log misses the first gesture on a newly active canvas
- where: apps/guide-stoat/src/steps/46-chart/Stoat.tsx:307 (StoatEditor)
- scenario: In the production guide, use the main canvas, then click or start a drag on the overview. Only the active canvas is watched, and the watcher for the overview is attached in a React effect after the input that activates it. The chapter's log implementation starts its cursor at the end even if that input was recorded. The first dispatch in the newly active canvas is therefore absent from the log.
- evidence: read
- severity: low
- size: function
- cause: trace subscription starts after the activating event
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

<!-- done: 10 findings, files read: 13 -->
