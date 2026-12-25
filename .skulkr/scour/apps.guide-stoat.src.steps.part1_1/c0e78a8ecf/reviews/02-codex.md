## Sidebar widening stops moving the resize seam once the spare space is used
- where: apps/guide-stoat/src/steps/05-tree/Stoat.css:15 (.stoat-stage)
- scenario: In a chapter viewport around 900 CSS pixels wide, widen the 260px sidebar toward 480px. Once the auto margin reaches zero, the fixed 560px stage and nonshrinking sidebar leave the seam at the canvas edge while extra width extends off the right side into the outer chapter's scroll area. The separator should track the resize and keep the panel's right edge anchored within the available width.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/05-tree/Stoat.tsx, apps/guide-stoat/src/steps/06-ops/Stoat.css, apps/guide-stoat/src/steps/06-ops/Stoat.tsx
- size: design
- cause: fixed-width canvas and sidebar limits independent of available width
- confidence: sure

## One Alt-click in Paint order creates several independent undo entries
- where: apps/guide-stoat/src/steps/06-ops/TreePanel.tsx:47 (TreePanel)
- scenario: With the initial scene visible, Alt-click Show work. LayerList sends one change map to show Work with its ancestors and hide unrelated rows. The panel invokes each recording mutator outside a batch, so Chapter 6's Undo entries counter advances multiple times and a single undo only partially reverses the solo. One gesture should produce one undo entry.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/05-tree/TreePanel.tsx
- size: function
- cause: multi-row toggle applied without a scene batch
- confidence: sure

## Move group and Turn group throw when the group is locked
- where: apps/guide-stoat/src/steps/05-tree/Stoat.tsx:116 (StoatEditor)
- scenario: Close the group lock or the boxes layer lock in Paint order, then press Move group or Turn group. Both buttons stay enabled and call the lock-guarded setPose, which throws from the click handler. The controls should be unavailable while the group is effectively locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/06-ops/Stoat.tsx
- size: function
- cause: pose controls omit effective lock checks
- confidence: sure

## Add box throws when the boxes layer is locked
- where: apps/guide-stoat/src/steps/06-ops/Stoat.tsx:123 (StoatEditor)
- scenario: Lock the boxes layer with an empty added-box row and press Add box. The button only checks slot count, so it calls addBox and the first scene.add throws on the locked destination. The insertion control should be unavailable until the layer is unlocked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/06-ops/Stoat.tsx
- size: line
- cause: add eligibility checks capacity alone
- confidence: sure

## Delete box throws when the newest box or its label is locked
- where: apps/guide-stoat/src/steps/06-ops/Stoat.tsx:124 (StoatEditor)
- scenario: Add a box, lock it or its label in Paint order, then press Delete box. The count keeps the button enabled, but the deletion hits the lock guard on the box or its removal cascade and throws. The button should account for whether the newest box and its label can be removed.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/06-ops/edits.ts
- size: function
- cause: delete eligibility ignores locks on the removal subtree
- confidence: sure

## Recolor throws when a participating box is locked
- where: apps/guide-stoat/src/steps/06-ops/Stoat.tsx:125 (StoatEditor)
- scenario: Lock the visible Work box in Paint order, then press Recolor. The enabled command builds setData ops for every painted box, including Work, and the lock guard rejects the batch with an exception. The UI should prevent an unavailable full rotation of the fills.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/06-ops/edits.ts
- size: function
- cause: recolor eligibility ignores locks on affected boxes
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

<!-- done: 6 findings, files read: 18 -->
