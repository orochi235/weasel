## Locking the group leaves its transform buttons able to throw

- where: apps/guide-stoat/src/steps/05-tree/Stoat.tsx:100 (moveGroup, turnGroup)
- scenario: Lock the group in Paint order, then click Move group or Turn group. The enabled button calls setPose on a locked node and throws. Both controls should reflect the effective lock, including a lock on the boxes layer.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/06-ops/Stoat.tsx
- size: line
- cause: transform controls ignore effective locks
- confidence: sure

## Chapter 6 edit buttons attempt mutations prohibited by the panel's locks

- where: apps/guide-stoat/src/steps/06-ops/Stoat.tsx:123 (StoatEditor)
- scenario: Lock the boxes layer, then click Add box with a free slot, Delete box after adding one, or Recolor. The buttons remain enabled and their handlers attempt guarded scene writes that throw. Locking the newest box also leaves Delete enabled, and locking an original box leaves Recolor able to throw during the batch. Availability should reflect the locks relevant to each edit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/06-ops/edits.ts
- size: function
- cause: button availability ignores scene lock guards
- confidence: sure

## A single panel solo gesture records multiple undo entries

- where: apps/guide-stoat/src/steps/06-ops/TreePanel.tsx:46 (TreePanel, write)
- scenario: Alt-click Work's visibility checkbox with the initial tree visible. LayerList supplies one change map to show Work with its containers and hide unrelated rows. Each changed flag is recorded separately, so the undo readout jumps by several entries and a single undo would restore only part of the gesture. The gesture should record one batch.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/05-tree/TreePanel.tsx
- size: function
- cause: per-row mutators run outside a batch
- confidence: sure

## The resize seam stops following the pointer once horizontal space runs out

- where: apps/guide-stoat/src/steps/05-tree/Stoat.css:15 (.stoat-stage)
- scenario: Open the 832px chapter embed and drag the seam left to widen the panel. The 560px canvas and fixed-width sidebar cannot shrink. Once the automatic margin reaches zero, the seam stays at the canvas edge while the right side of the panel moves outside the visible frame. Widening from a left-edge handle should move that edge within the space available.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/05-tree/Stoat.tsx, apps/guide-stoat/src/steps/06-ops/Stoat.css, apps/guide-stoat/src/steps/06-ops/Stoat.tsx
- size: function
- cause: resize bounds ignore available width
- confidence: sure

## A shallow window can collapse the tree panel to zero height

- where: apps/guide-stoat/src/steps/06-ops/Stoat.css:43 (.stoat-body)
- scenario: Open the chapter in a short window where the picker and toolbars consume the step's visible height. The height-constrained editor lets its body shrink to zero, and the stretching scrollable sidebar has no usable viewport. The fixed-height canvas can still overflow into the outer step scroller, but scrolling that step cannot reveal any tree controls. The body needs enough height to keep its controls reachable in the outer scroller.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/05-tree/Stoat.css
- size: line
- cause: scroll pane has no usable minimum height
- confidence: sure

## Files read

apps/guide-stoat/src/steps/02-scene/Stoat.tsx
apps/guide-stoat/src/steps/03-view/PageCaption.tsx
apps/guide-stoat/src/steps/03-view/Stoat.css
apps/guide-stoat/src/steps/03-view/Stoat.tsx
apps/guide-stoat/src/steps/04-paint/PageCaption.tsx
apps/guide-stoat/src/steps/04-paint/Stoat.css
apps/guide-stoat/src/steps/04-paint/Stoat.tsx
apps/guide-stoat/src/steps/04-paint/drawBox.ts
apps/guide-stoat/src/steps/05-tree/PageCaption.tsx
apps/guide-stoat/src/steps/05-tree/Stoat.css
apps/guide-stoat/src/steps/05-tree/Stoat.tsx
apps/guide-stoat/src/steps/05-tree/TreePanel.tsx
apps/guide-stoat/src/steps/05-tree/drawBox.ts
apps/guide-stoat/src/steps/06-ops/PageCaption.tsx
apps/guide-stoat/src/steps/06-ops/Stoat.css
apps/guide-stoat/src/steps/06-ops/Stoat.tsx
apps/guide-stoat/src/steps/06-ops/TreePanel.tsx
apps/guide-stoat/src/steps/06-ops/drawBox.ts

<!-- done: 5 findings, files read: 18 -->
