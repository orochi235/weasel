## Zooming out and back in shifts the page away from its original position

- where: apps/guide-stoat/src/steps/03-view/Stoat.tsx:39 (Stoat)
- scenario: Press 100%, Zoom out three times, and Zoom in three times. The third zoom out makes the visible world wider than the 1,000-unit pan rectangle, so the camera centers on world x=300 instead of preserving world x=280 at the canvas center. Zooming back in keeps x=300 at the center. The page ends up 20 pixels left of where it started, despite the documented center anchor.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/04-paint/Stoat.tsx, apps/guide-stoat/src/steps/05-tree/Stoat.tsx, apps/guide-stoat/src/steps/06-ops/Stoat.tsx, docs/guide/content/03-where-things-are.md
- size: design
- cause: pan clamping overrides the zoom anchor
- confidence: sure

## Move group can strand both boxes outside the reachable view

- where: apps/guide-stoat/src/steps/05-tree/Stoat.tsx:107 (moveGroup)
- scenario: In Chapter 5, press Move group 20 times. Work and Done now start at world y=840. Even at 25%, the farthest bottom the camera can show is y=790 because it centers the 1,280-unit viewport on the fixed pan rectangle. Fit page fits the paper, and the chapter has no reverse move or undo control, so the boxes can only be recovered by reloading. The same sequence is available in Chapter 6. Keep the moved group reachable or provide a way to bring it back.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/06-ops/Stoat.tsx, apps/guide-stoat/src/steps/06-ops/edits.ts
- size: design
- cause: unbounded movement with fixed camera bounds
- confidence: sure

## The sidebar exceeds the frame when fewer than 200 pixels remain beside the canvas

- where: apps/guide-stoat/src/steps/05-tree/Stoat.tsx:48 (sideMaxIn)
- scenario: Open Chapter 5 or 6 with a 720-pixel-wide body. After the 560-pixel canvas and 5-pixel seam, 155 pixels remain. sideMaxIn still returns 200, so the nonshrinking sidebar sticks out by 45 pixels and its right edge requires horizontal scrolling. The guide says the measured width keeps the sidebar within the room the frame leaves.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/05-tree/Stoat.css, apps/guide-stoat/src/steps/06-ops/Stoat.tsx
- size: design
- cause: the splitter minimum overrides the frame cap
- confidence: sure

## Canceling a sidebar drag can discard the width saved before the frame narrowed

- where: apps/guide-stoat/src/steps/05-tree/Stoat.tsx:146 (StoatEditor)
- scenario: Set the sidebar to 400 pixels, then narrow the body so the sidebar displays at 240 pixels. Start a drag, shrink the pane, and cancel with Escape. ResizeHandle restores its starting displayed value of 240 through onInput, which Stoat stores as the requested width. Widen the frame again and the sidebar stays at 240, even though the canceled drag should leave the original 400-pixel request intact.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/06-ops/Stoat.tsx
- size: function
- cause: live resize input overwrites the requested width
- confidence: sure

## Soloing a node on a higher layer can hide the node itself

- where: apps/guide-stoat/src/steps/06-ops/TreePanel.tsx:27 (layerRow)
- scenario: Follow Chapter 5's documented higher-layer child case, with a visible group on a lower layer and its visible child on an upper layer. Alt-click the child's visibility checkbox. The layer list keeps the upper layer and child visible and switches the actual parent node off because it is outside the child's displayed branch. The scene then hides the child through its parent's hidden flag, so the row stays checked while the soloed node vanishes.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/05-tree/TreePanel.tsx
- size: design
- cause: the layer projection drops ancestry used by visibility solo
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

<!-- done: 5 findings, files read: 14 -->
