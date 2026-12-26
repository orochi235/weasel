## The minimum sidebar width makes the layout overflow ordinary narrow frames
- where: apps/guide-stoat/src/steps/05-tree/Stoat.tsx:48 (sideMaxIn); apps/guide-stoat/src/steps/06-ops/Stoat.tsx:50 (sideMaxIn)
- scenario: Open chapter 5 or 6 with a 700px-wide body. A 560px canvas and 5px seam leave 135px, but the sidebar is still at least 200px and cannot shrink. Its rightmost 65px lie outside the visible frame, so reaching the panel controls can require scrolling the entire chapter sideways. The guide says the sidebar shows only the space the frame leaves beside the canvas.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/05-tree/Stoat.css
- size: design
- cause: fixed pane minima exceed the available width
- confidence: sure

## Canceling a sidebar drag can permanently discard the width set before the frame narrowed
- where: apps/guide-stoat/src/steps/05-tree/Stoat.tsx:146 (StoatEditor); apps/guide-stoat/src/steps/06-ops/Stoat.tsx:144 (StoatEditor)
- scenario: Start with the default 260px sidebar, narrow the frame until it displays 220px, drag the seam to 210px, and press Escape. ResizeHandle sends the starting displayed width of 220px through onInput. Stoat stores that as the requested width, so widening the frame leaves the sidebar at 220px. Canceling should preserve the 260px preference that existed before the drag.
- evidence: read
- severity: low
- fix:
- size: function
- cause: drag rollback restores the displayed width into preference state
- confidence: sure

## Soloing a child on a higher layer can hide the child itself
- where: apps/guide-stoat/src/steps/05-tree/TreePanel.tsx:26 (layerRow); apps/guide-stoat/src/steps/06-ops/TreePanel.tsx:26 (layerRow)
- scenario: Use the cross-layer parenting described in chapter 5, with a group on a lower layer and a box child on an upper layer. Alt-click the box's visibility checkbox. The box is a root in the upper layer's list, so LayerList's solo keeps the box and upper layer but writes hidden to the group on the lower layer. The scene inherits that hidden flag through the actual parent, so the box disappears when it should be shown alone.
- evidence: read
- severity: low
- fix:
- size: design
- cause: visibility solo uses paint-order row ancestry in place of scene ancestry
- confidence: sure

## Files read

apps/guide-stoat/src/steps/02-scene/Stoat.tsx
apps/guide-stoat/src/steps/03-view/PageCaption.tsx
apps/guide-stoat/src/steps/03-view/Stoat.css
apps/guide-stoat/src/steps/03-view/Stoat.tsx
apps/guide-stoat/src/steps/03-view/page.ts
apps/guide-stoat/src/steps/04-paint/Stoat.tsx
apps/guide-stoat/src/steps/04-paint/drawBox.ts
apps/guide-stoat/src/steps/05-tree/Stoat.css
apps/guide-stoat/src/steps/05-tree/Stoat.tsx
apps/guide-stoat/src/steps/05-tree/TreePanel.tsx
apps/guide-stoat/src/steps/05-tree/drawBox.ts
apps/guide-stoat/src/steps/05-tree/model.ts
apps/guide-stoat/src/steps/06-ops/Stoat.tsx
apps/guide-stoat/src/steps/06-ops/TreePanel.tsx

<!-- done: 3 findings, files read: 14 -->
