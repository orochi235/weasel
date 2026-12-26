## Fit page and Next page can navigate to hidden pages
- where: apps/guide-stoat/src/steps/27-clipboard/commands.ts:44 (commandsOf)
- scenario: Hide Page 1 with the Selection List visibility checkbox while viewing Page 2, then click Next page. The wrapped page lookup sends the canvas to hidden Page 1, where there is no paper or page content. Fit page there fits the hidden page again. Both commands should choose among the visible pages.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx
- size: line
- cause: page navigation receives unfiltered page placements
- confidence: sure

## Add box inserts into a hidden lane
- where: apps/guide-stoat/src/steps/27-clipboard/edits.ts:39 (canAddBox)
- scenario: Hide Page 1 from the Boxes panel, then click Add box while its lane has space. The command stays enabled and adds an invisible box to the lane, consuming a slot and an undo entry. The shared insertion rules refuse hidden parents, including parents hidden by an ancestor.
- evidence: read
- severity: medium
- size: line
- cause: lane eligibility checks locks and capacity but ignores inherited visibility
- confidence: sure

## A partially successful clipboard paste reports its omissions twice
- where: apps/guide-stoat/src/steps/27-clipboard/clipboard.ts:45 (useStoatClipboard)
- scenario: Copy Start and its link to Work without copying Work, then paste from the toolbar. The paste omits the link and inserts the box. The hook calls its onPasted callback once before dispatch through onPasteOmitted and again after dispatch through onPaste. A callback observing the documented per-paste report sees two notifications for one paste. Stoat's status setter displays the same text both times.
- evidence: read
- severity: low
- fix: packages/editing/src/clipboard/clipboardOps.ts, packages/editing/src/clipboard/materializePaste.ts
- size: function
- cause: the hook forwards overlapping omission and completion callbacks
- confidence: sure

## Files read

apps/guide-stoat/src/steps/27-clipboard/clipboard.ts
apps/guide-stoat/src/steps/27-clipboard/commands.ts
apps/guide-stoat/src/steps/27-clipboard/connect.ts
apps/guide-stoat/src/steps/27-clipboard/document.ts
apps/guide-stoat/src/steps/27-clipboard/drawBox.ts
apps/guide-stoat/src/steps/27-clipboard/edits.ts
apps/guide-stoat/src/steps/27-clipboard/file.ts
apps/guide-stoat/src/steps/27-clipboard/link.ts
apps/guide-stoat/src/steps/27-clipboard/model.ts
apps/guide-stoat/src/steps/27-clipboard/paint.ts
apps/guide-stoat/src/steps/27-clipboard/preset.ts
apps/guide-stoat/src/steps/27-clipboard/stencilDrop.ts
apps/guide-stoat/src/steps/27-clipboard/stencilHandler.ts
apps/guide-stoat/src/steps/27-clipboard/stencils.ts
<!-- done: 3 findings, files read: 14 -->
