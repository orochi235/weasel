## Canceling a sidebar resize discards its preferred width
- where: apps/guide-stoat/src/steps/05-tree/Stoat.tsx:146 (StoatEditor)
- scenario: Open chapter 5 or 6 in a wide window, set the sidebar to 400 px, then narrow the body to 800 px so the displayed width is 235 px. Drag the separator to shrink it and press Escape. The visible width goes back to 235 px, but widening the window again leaves it at 235 px. Cancel should preserve the original 400 px preference. The handle restores its starting displayed value through onInput, which writes directly to the same state that holds the unclamped preference.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/06-ops/Stoat.tsx
- size: function
- cause: Preview and preferred width share one state value
- confidence: sure

## Soloing a child on a higher layer hides it through its parent
- where: apps/guide-stoat/src/steps/06-ops/TreePanel.tsx:27 (layerRow)
- scenario: Use the cross-layer parenting documented in chapter 5 with this panel, or load such a scene in chapter 11. Start with a visible group on the lower layer and a visible child on the upper layer. Alt-click the child's Show checkbox. The panel puts the child directly under the upper layer row, so LayerList's solo logic preserves that row and the child but hides the actual group as an unrelated row. The child's checkbox stays checked and its canvas paint disappears through the group's hidden flag. Solo should keep the scene ancestors needed to draw the child.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/05-tree/TreePanel.tsx
- size: function
- cause: Solo uses paint-layer row ancestry as scene ancestry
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

<!-- done: 2 findings, files read: 14 -->
