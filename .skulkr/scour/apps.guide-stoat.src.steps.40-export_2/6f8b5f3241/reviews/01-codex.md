## Resizing from the overview bypasses Stoat’s box size floor
- where: apps/guide-stoat/src/steps/40-export/Stoat.tsx:313 (StoatEditor)
- scenario: Resize the same box below 60 × 40 from the two canvases. The main canvas installs the clamp and the overview edits the same scene with the default resize configuration.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing overview selectTool configuration
- confidence: sure

## Paste status attributes every omission to the first reason
- where: apps/guide-stoat/src/steps/40-export/clipboard.ts:18 (omissionNote)
- scenario: Copy a link without its endpoints and a child whose container is omitted. The status combines both omissions in one count but describes only the first reason, so it gives no explanation for the other omission.
- evidence: read
- severity: low
- fix:
- size: function
- cause: first reason used for mixed omissions
- confidence: sure

## Connect snaps to a box that was hidden in the paint-order panel
- where: apps/guide-stoat/src/steps/40-export/centers.ts:16 (BOX_CENTERS.collect)
- scenario: Hide Work in the tree and drag Start’s connection handle near Work’s old center. The source still offers its center because renderOrderNodes includes hidden nodes and drawnBox reads geometry. The overlay can land on an invisible target that the drop picker will reject.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: snap candidates ignore effective visibility
- confidence: sure

## Clicking a connection handle with Shift or Ctrl leaves a claimed press unhandled
- where: apps/guide-stoat/src/steps/40-export/connect.ts:120 (connectContribution)
- scenario: Hold Shift or Ctrl over a selected box’s handle and click without crossing the drag threshold. The handle claims the pointer and the drag binding accepts those modifiers, but the click absorber only matches the unmodified click. The claimed click can fall through to the development warning the absorber was added to prevent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inconsistent modifier specifications for handle gestures
- confidence: likely

## Recolor changes fills on locked boxes
- where: apps/guide-stoat/src/steps/40-export/edits.ts:59 (recolor)
- scenario: Lock Start in the tree and run Edit → Recolor. The action includes Start in the rotation and applies a data write directly, even though the Style panel’s paint action refuses to write a locked box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/commands.ts
- size: function
- cause: direct paint writes omit the lock check
- confidence: sure

## Add box accepts a locked lane
- where: apps/guide-stoat/src/steps/40-export/edits.ts:32 (canAddBox)
- scenario: Lock the lane with a free slot and press B. The command checks only the child count and inserts into that lane, which can also reflow its existing children. The lock should prevent editing the lane this way.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: availability and mutation ignore the destination lock
- confidence: sure

## The 100% command jumps away from the page being inspected
- where: apps/guide-stoat/src/steps/40-export/commands.ts:81 (useCommands)
- scenario: Visit the second page and choose 100%. The command resets translation to the world origin along with the scale, taking the user to the first page. A scale command should keep the current view’s subject in view.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: full home-view reset used for a scale command
- confidence: sure

## Files read

apps/guide-stoat/src/steps/40-export/Stoat.tsx
apps/guide-stoat/src/steps/40-export/StylePanel.tsx
apps/guide-stoat/src/steps/40-export/TreePanel.tsx
apps/guide-stoat/src/steps/40-export/arrange.ts
apps/guide-stoat/src/steps/40-export/centers.ts
apps/guide-stoat/src/steps/40-export/clipboard.ts
apps/guide-stoat/src/steps/40-export/commands.ts
apps/guide-stoat/src/steps/40-export/connect.ts
apps/guide-stoat/src/steps/40-export/cursors.ts
apps/guide-stoat/src/steps/40-export/document.ts
apps/guide-stoat/src/steps/40-export/drawBox.ts
apps/guide-stoat/src/steps/40-export/edits.ts

<!-- done: 7 findings, files read: 12 -->
