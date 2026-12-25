## Disabled nested groups still open from a control bar
- where: packages/labkit/src/controls/ControlBar.tsx:123 (ControlBar)
- scenario: Put a named panel with a false enableIf inside an enabled bar. Its trigger opens the popover by pointer or keyboard, even though the group is disabled. In the same bar a disabled compound leaf has a disabled popover trigger.
- evidence: read
- severity: low
- fix: packages/ui/src/components/PrefsBar/barNodes.tsx
- size: function
- cause: Nested popover triggers receive no enabled state
- confidence: sure

## Reset buttons disappear from inline groups inside bars
- where: packages/labkit/src/controls/ControlBar.tsx:123 (ControlBar)
- scenario: Edit a setting in a resettable named section nested under a bar. The section is flattened into a run and its reset control is missing. A resettable bar itself or a nested panel that opens from the bar exposes the reset.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelNode.tsx, packages/ui/src/components/PrefsBar/barNodes.tsx
- size: design
- cause: Only the outer bar and opened groups receive reset controls
- confidence: sure

## A renderer registered for a text-list entry is ignored by the dialog
- where: packages/labkit/src/controls/CompoundRow.tsx:49 (CompoundControl)
- scenario: Pass ControlPanel a text list at tags and a renderer registered under tags.0, then open the list dialog. Its first entry uses the stock text editor. A string-kind renderer makes the same dialog use PrefControl, whose entry renderer lookup supports tags.0.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/renderLeaf.tsx
- size: function
- cause: The fast path checks the string kind and skips entry-path overrides
- confidence: sure

## Matrix editors cannot shrink to fit narrow viewports
- where: packages/labkit/src/controls/ControlMatrix.less:317 (.lk-control-matrix__editor)
- scenario: Open an editable numeric cell in a matrix embedded in a 220px-wide iframe. The editor remains at least 240px wide, so positioning alone cannot keep the full editor within the viewport. The matrix itself can fit the narrow frame.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Fixed editor width without a viewport cap
- confidence: sure

## RTL matrix row labels put the column gutter on the wrong side
- where: packages/labkit/src/controls/ControlMatrix.less:112 (.lk-control-matrix__label)
- scenario: Display the matrix with dir="rtl". Labels align to the right and value cells sit to their left, but the label padding is still on the right. The intended gutter between the labels and their adjacent values moves to the outside edge.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Physical right padding on a logically aligned header
- confidence: sure

## Files read

packages/labkit/src/controls/AutoControls.stories.tsx
packages/labkit/src/controls/CompoundRow.tsx
packages/labkit/src/controls/ControlBar.tsx
packages/labkit/src/controls/ControlMatrix.less
packages/labkit/src/controls/ControlMatrix.stories.less
packages/labkit/src/controls/ControlMatrix.stories.tsx

<!-- done: 5 findings, files read: 6 -->
