## Compound text lists bypass renderers registered for individual entries
- where: packages/labkit/src/controls/CompoundRow.tsx:49 (CompoundControl)
- scenario: Give a ControlPanel with a string list at `tags` a renderer at `tags.0`. Opening the list dialog draws the first entry as a plain text field. PrefControl's list dispatch checks for entry-specific renderers and would route the entry to the supplied renderer.
- evidence: read
- severity: medium
- size: function
- cause: incomplete text fast-path eligibility check
- confidence: sure

## Compound dialog conditions read stale pinned values for auto siblings
- where: packages/labkit/src/controls/CompoundRow.tsx:122 (CompoundRow)
- scenario: Keep a raw setting of 1 for an auto number whose resolver now returns 3, and make a field inside an object dialog visible when that setting equals 3. Panel row conditions see 3 through `shown`. Inside the dialog, only the object path is replaced in raw `config`, so the field's condition sees 1 and hides it even though the setting in effect is 3.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlRow.tsx
- size: line
- cause: draft merged into raw config
- confidence: sure

## Disabled matrix cells with a reason still look interactive
- where: packages/labkit/src/controls/ControlMatrix.less:143 (disabled cell styles)
- scenario: Disable a cell through `enableIf` and give it a disabled reason so keyboard users can focus it and read the explanation. MatrixCell sets `aria-disabled` and keeps the control focusable. The stylesheet leaves it undimmed with a pointer cursor, and hovering a value button or switch still paints the enabled hover treatment. The cell should look disabled while preserving focus and the reason.
- evidence: read
- severity: low
- size: line
- cause: disabled styles only match native disabled state
- confidence: sure

## Files read

packages/labkit/src/controls/AutoControls.stories.tsx
packages/labkit/src/controls/CompoundRow.tsx
packages/labkit/src/controls/ControlBar.tsx
packages/labkit/src/controls/ControlMatrix.less
packages/labkit/src/controls/ControlMatrix.stories.less
packages/labkit/src/controls/ControlMatrix.stories.tsx

<!-- done: 3 findings, files read: 6 -->
