## Fit page and Next page can land on a hidden page
- where: apps/guide-stoat/src/steps/23-containers/commands.ts:66 (commandsOf)
- scenario: Hide page 2 in the Paint order tree, then invoke Next page from page 1. The command fits the hidden page and presents blank workspace. Fit page can then keep fitting that same blank area because both commands rank all placed pages. Navigation should use the pages that are shown.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/Stoat.tsx, apps/guide-stoat/src/steps/23-containers/commands.ts
- size: function
- cause: navigation receives the unfiltered page list
- confidence: sure

## Fitting a page can make Zoom out zoom in
- where: apps/guide-stoat/src/steps/23-containers/commands.ts:59 (commandsOf)
- scenario: At a canvas width of 170 CSS pixels, Fit page fits the 600-unit page at 23% after its two 16-pixel margins. Zoom out then clamps the requested 18.4% to 25%, making the page larger. Zoom out should reduce the scale or leave it at its limit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/commands.ts, apps/guide-stoat/src/steps/23-containers/pages.ts
- size: function
- cause: page fitting and toolbar zoom use different scale bounds
- confidence: sure

## Opening another document leaves the previous document's guides active
- where: apps/guide-stoat/src/steps/23-containers/commands.ts:86 (commandsOf)
- scenario: Save a document, drag a guide from a ruler, then open the saved document. The guide remains visible and continues to snap edits even though it was created after the save. The previous chapter clears the guide store on a successful load, and guide edits are session-only in saved history.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/commands.ts, apps/guide-stoat/src/steps/23-containers/file.ts, apps/guide-stoat/src/steps/23-containers/rulers.ts, apps/guide-stoat/src/steps/23-containers/Stoat.tsx
- size: function
- cause: successful Open no longer resets the guide store
- confidence: sure

## Rounded boxes intercept clicks in their empty corners
- where: apps/guide-stoat/src/steps/23-containers/drawBox.ts:22 (BOX_PAINTER)
- scenario: At high zoom, move or connect through the empty corner of a rounded box with another box underneath. The top box can win the pick even when the pointer is outside its rounded body and the screen-space pick tolerance. Shape picking falls back to the pose rectangle because this painter dropped the rounded silhouette supplied in chapter 18.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/23-containers/drawBox.ts
- size: line
- cause: missing rounded silhouette
- confidence: sure

## Links between boxes in the same lane disappear on release
- where: apps/guide-stoat/src/steps/23-containers/connect.ts:23 (addLink)
- scenario: Use Add box twice, then connect the two lane boxes. The draft shows the connection, but the committed link is entirely behind the lane's opaque body. Both centers and the segment between them are inside that body, so the user sees the line disappear even though Connect adds a history entry.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/connect.ts
- size: function
- cause: links are always inserted below all page content
- confidence: sure

## Group can put a non-box child in a lane slot
- where: apps/guide-stoat/src/steps/23-containers/lane.ts:14 (LANE_LAYOUT)
- scenario: Add two boxes to the lane, select both in the selection list, and press Group. The new group's parent is the shared lane, and the layout accepts the group as a single slot occupant because it checks only the count. Dropping that same group into a lane is rejected by the box-only rule. The layout should enforce the same restriction on structural edits.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/lane.ts
- size: function
- cause: child role checked only during drag admission
- confidence: sure

## Add box can silently add to a hidden lane
- where: apps/guide-stoat/src/steps/23-containers/edits.ts:34 (laneOf)
- scenario: Hide the lane in the Paint order tree and press Add box. The command remains enabled and consumes a slot with an invisible box because render order includes hidden nodes. With no visible lane to receive it, the command should report that it cannot add a box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/edits.ts
- size: line
- cause: lane search ignores inherited visibility
- confidence: sure

## Opening fit can capture the canvas before the sidebar settles
- where: apps/guide-stoat/src/steps/23-containers/commands.ts:47 (useOpeningFit)
- scenario: Open Stoat in a roughly 420-pixel frame with the default 260-pixel sidebar preference. The unmeasured layout starts side by side. If the canvas handle becomes available in that layout, the first fit uses the narrow column and marks the element as fitted. The measured layout then stacks the sidebar and widens the canvas, leaving the first page fitted to the earlier width.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/commands.ts, apps/guide-stoat/src/steps/23-containers/sideFit.ts, apps/guide-stoat/src/steps/23-containers/Stoat.tsx
- size: function
- cause: one-shot fit does not wait for measured sidebar layout
- confidence: likely

## Files read

apps/guide-stoat/src/steps/23-containers/commands.ts
apps/guide-stoat/src/steps/23-containers/connect.ts
apps/guide-stoat/src/steps/23-containers/document.ts
apps/guide-stoat/src/steps/23-containers/drawBox.ts
apps/guide-stoat/src/steps/23-containers/edits.ts
apps/guide-stoat/src/steps/23-containers/file.ts
apps/guide-stoat/src/steps/23-containers/lane.ts
apps/guide-stoat/src/steps/23-containers/menus.ts
apps/guide-stoat/src/steps/23-containers/model.ts
apps/guide-stoat/src/steps/23-containers/pages.ts
apps/guide-stoat/src/steps/23-containers/paint.ts
apps/guide-stoat/src/steps/23-containers/paper.ts
apps/guide-stoat/src/steps/23-containers/preset.ts
apps/guide-stoat/src/steps/23-containers/properties.ts
apps/guide-stoat/src/steps/23-containers/rulers.ts
apps/guide-stoat/src/steps/23-containers/sideFit.ts

<!-- done: 8 findings, files read: 16 -->
