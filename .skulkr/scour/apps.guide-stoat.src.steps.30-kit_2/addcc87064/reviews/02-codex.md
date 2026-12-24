## The overview bypasses Stoat’s minimum resize dimensions
- where: apps/guide-stoat/src/steps/30-kit/Stoat.tsx:240 (StoatEditor)
- scenario: Select Start in the overview and drag a resize handle below 60 × 40 world units. The overview edits the same scene through the default resize behavior, while the main canvas applies Stoat’s 60 × 40 clamp. Either editing surface should enforce the same minimum.
- evidence: read
- severity: medium
- size: line
- cause: resize options passed only to the main canvas
- confidence: sure

## Hiding a page leaves its white sheet on both canvases
- where: apps/guide-stoat/src/steps/30-kit/Stoat.tsx:103 (StoatEditor)
- scenario: Uncheck page-1 in the Paint order tree. Its contents disappear, but its white paper remains because the separately rendered paper layer paints every placed page. The visibility toggle should hide the sheet as well.
- evidence: read
- severity: medium
- size: function
- cause: page paint ignores scene visibility
- confidence: sure

## Add box stays enabled when the lane is locked
- where: apps/guide-stoat/src/steps/30-kit/Stoat.tsx:143 (StoatEditor)
- scenario: Lock the opening lane in Paint order while it still has free slots, then click Add box or press B. The action’s enabled check only asks whether the lane has space, so it reaches scene.add with a locked parent and throws. It should refuse with a lock reason before invoking the edit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/30-kit/edits.ts
- size: line
- cause: missing destination lock check
- confidence: sure

## Recolor attempts to edit locked boxes
- where: apps/guide-stoat/src/steps/30-kit/commands.ts:93 (commandsOf)
- scenario: Lock Work in Paint order and choose Recolor. The command is still enabled and constructs a setData op for Work as part of its paint cycle. The scene rejects that write. Recolor should account for locked boxes before applying the cycle.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/30-kit/edits.ts
- size: function
- cause: unchecked recolor targets
- confidence: sure

## A modified click on a connection handle has no receiver
- where: apps/guide-stoat/src/steps/30-kit/connect.ts:116 (connectContribution)
- scenario: Hold Shift when pressing the connection handle, then release without moving far enough to start a drag. The exclusive handle claims the pointer press, but the click binding only matches unmodified clicks. The claimed click is dropped and can warn in development instead of reaching the no-op handler.
- evidence: read
- severity: low
- size: line
- cause: missing click modifier allowances
- confidence: sure

## Resizing an opening box leaves its label centered in the old bounds
- where: apps/guide-stoat/src/steps/30-kit/document.ts:42 (label)
- scenario: Shrink Start from 120 × 80 to 60 × 40 with its bottom-right handle. Its text is still laid out in a separate 120 × 80 child pose, placing its center at the resized box’s bottom-right corner. The label should remain centered in the resized box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/30-kit/Stoat.tsx
- size: design
- cause: fixed child pose independent of box size
- confidence: sure

## Files read

apps/guide-stoat/src/steps/30-kit/Stoat.tsx
apps/guide-stoat/src/steps/30-kit/StoatMenuBar.tsx
apps/guide-stoat/src/steps/30-kit/StylePanel.tsx
apps/guide-stoat/src/steps/30-kit/TreePanel.tsx
apps/guide-stoat/src/steps/30-kit/arrange.ts
apps/guide-stoat/src/steps/30-kit/centers.ts
apps/guide-stoat/src/steps/30-kit/clipboard.ts
apps/guide-stoat/src/steps/30-kit/commands.ts
apps/guide-stoat/src/steps/30-kit/connect.ts
apps/guide-stoat/src/steps/30-kit/document.ts
apps/guide-stoat/src/steps/30-kit/drawBox.ts

<!-- done: 6 findings, files read: 11 -->
