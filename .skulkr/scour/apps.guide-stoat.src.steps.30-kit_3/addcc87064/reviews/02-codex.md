## Links reverse direction where two connected boxes overlap
- where: apps/guide-stoat/src/steps/30-kit/link.ts:34 (endsOf)
- scenario: Connect two 120-wide boxes in the same row and drag the target to 90 units right of the source with snapping off. Each center is outside the other box, so both edge calculations succeed, but the source edge is at x=120 and the target edge at x=90 relative to the source's left edge. The arrow runs left across the overlap instead of disappearing until there is space between the facing edges.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/30-kit/link.ts
- size: line
- cause: no check for crossed endpoints
- confidence: sure

## An older Open can replace the document chosen afterward
- where: apps/guide-stoat/src/steps/30-kit/file.ts:29 (openFromFile)
- scenario: Choose a large Stoat save, then use Open again and choose a small save while the first file is still being read. The picker releases its gesture when a file is chosen, so both reads can be pending. If the small file finishes first, the large file later replaces its scene, history, and success status. The last file chosen should win.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/30-kit/file.ts, apps/guide-stoat/src/steps/30-kit/commands.ts
- size: function
- cause: no per-scene guard for superseded reads
- confidence: sure

## The history slider reports blue for fills it cannot represent
- where: apps/guide-stoat/src/steps/30-kit/toolbars.tsx:94 (HistoryBar)
- scenario: Paint Start with Stoat's default paint color, which is outside BOX_COLORS. colorIndexOf returns -1 and the slider announces the blue palette entry as its value even though Start has a different fill. The control should indicate that no palette entry matches.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/30-kit/toolbars.tsx
- size: function
- cause: unmatched fills mapped to first palette entry
- confidence: sure

## Duplicate can put a fifth box in a four-slot lane
- where: apps/guide-stoat/src/steps/30-kit/lane.ts:26 (LaneDrops)
- scenario: Add boxes until the lane contains four, select one of those boxes, and click Duplicate in the Edit toolbar. Duplicate retains the original's parent through copyOps and never calls canDropInto, so the lane gets a fifth child even though Add box and drag/drop refuse the same capacity increase.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/30-kit/lane.ts, packages/editing/src/actions/edit/duplicate.ts
- size: design
- cause: lane capacity enforced only on individual entry points
- confidence: sure

## The history slider stays operable after Start is deleted
- where: apps/guide-stoat/src/steps/30-kit/toolbars.tsx:107 (HistoryBar)
- scenario: Delete Start with the Edit toolbar, then use the adjacent history slider with the keyboard or pointer. It still presents an editable value, yet setBoxColor returns without changing anything because the target is gone. The slider should be unavailable until a valid target returns.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/30-kit/toolbars.tsx
- size: function
- cause: no target-availability check in the control
- confidence: sure

## Files read
apps/guide-stoat/src/steps/30-kit/edits.ts
apps/guide-stoat/src/steps/30-kit/file.ts
apps/guide-stoat/src/steps/30-kit/fonts.ts
apps/guide-stoat/src/steps/30-kit/handle.ts
apps/guide-stoat/src/steps/30-kit/label.ts
apps/guide-stoat/src/steps/30-kit/lane.ts
apps/guide-stoat/src/steps/30-kit/link.ts
apps/guide-stoat/src/steps/30-kit/menus.ts
apps/guide-stoat/src/steps/30-kit/pages.ts
apps/guide-stoat/src/steps/30-kit/paint.ts
apps/guide-stoat/src/steps/30-kit/prefs.ts
apps/guide-stoat/src/steps/30-kit/preset.ts
apps/guide-stoat/src/steps/30-kit/properties.ts
apps/guide-stoat/src/steps/30-kit/rulers.ts
apps/guide-stoat/src/steps/30-kit/shell.ts
apps/guide-stoat/src/steps/30-kit/stencilDrop.ts
apps/guide-stoat/src/steps/30-kit/stencilHandler.ts
apps/guide-stoat/src/steps/30-kit/stencils.ts
apps/guide-stoat/src/steps/30-kit/toolbars.tsx
apps/guide-stoat/src/steps/30-kit/tools.ts

<!-- done: 5 findings, files read: 20 -->
