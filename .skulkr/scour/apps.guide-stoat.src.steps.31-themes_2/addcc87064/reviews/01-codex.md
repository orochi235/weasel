## Connect can snap to a center its drop picker will reject
- where: apps/guide-stoat/src/steps/31-themes/connect.ts:71 (connectAction.start)
- scenario: Enter the opening group, start a connection from Work, and drag near Start's center outside the entered group. The center source can advertise Start and draw a snap mark there, but the canvas picker excludes Start from hits in this scope, so release creates no link. The preview should only advertise targets the drop can accept.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/centers.ts
- size: function
- cause: snap and drop use different target eligibility
- confidence: sure

## Modified handle clicks are claimed without a matching binding
- where: apps/guide-stoat/src/steps/31-themes/connect.ts:122 (connectContribution)
- scenario: Hold Shift or Ctrl before pressing a connection handle, then release without moving past the drag threshold. The exclusive handle claims the press, but only the drag binding accepts those modifiers. The click is dropped and can emit the development warning the grab action was added to prevent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: click binding omits the handle's supported modifiers
- confidence: sure

## Resizing through the overview bypasses Stoat's minimum box size
- where: apps/guide-stoat/src/steps/31-themes/Stoat.tsx:263 (StoatEditor)
- scenario: Select Start and drag a resize handle inward on the overview canvas. It edits the same node using the editing preset but never receives the 60-by-40 clamp passed to the main canvas. The overview can therefore commit a size the same drag in the main canvas would refuse.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: resize policy is passed to only one canvas
- confidence: sure

## The paint controls remain editable when a selected box is locked
- where: apps/guide-stoat/src/steps/31-themes/StylePanel.tsx:32 (PaintRow)
- scenario: Select Start and Work, then lock Work through the tree. The Style panel still offers an enabled Fill and Stroke editor. Choosing a paint changes neither box because the paint action rejects the entire explicit target list when any target is locked. The fields should reflect that refusal before the user attempts an edit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: paint field access ignores the action's lock check
- confidence: sure

## Hiding a page in the tree leaves its paper visible
- where: apps/guide-stoat/src/steps/31-themes/Stoat.tsx:127 (StoatEditor)
- scenario: Uncheck page-1 in the Paint order tree. Its boxes disappear, but both canvases still paint the white sheet because the paper layer draws every placed page without consulting the page node's visibility. The page visibility toggle should hide the sheet along with its contents.
- evidence: read
- severity: low
- fix:
- size: function
- cause: separate paper layer ignores scene visibility
- confidence: sure

## Files read
apps/guide-stoat/src/steps/31-themes/Stoat.tsx
apps/guide-stoat/src/steps/31-themes/StoatMenuBar.tsx
apps/guide-stoat/src/steps/31-themes/StylePanel.tsx
apps/guide-stoat/src/steps/31-themes/TreePanel.tsx
apps/guide-stoat/src/steps/31-themes/arrange.ts
apps/guide-stoat/src/steps/31-themes/centers.ts
apps/guide-stoat/src/steps/31-themes/clipboard.ts
apps/guide-stoat/src/steps/31-themes/commands.ts
apps/guide-stoat/src/steps/31-themes/connect.ts
apps/guide-stoat/src/steps/31-themes/cursors.ts
apps/guide-stoat/src/steps/31-themes/document.ts
apps/guide-stoat/src/steps/31-themes/drawBox.ts
<!-- done: 5 findings, files read: 12 -->
