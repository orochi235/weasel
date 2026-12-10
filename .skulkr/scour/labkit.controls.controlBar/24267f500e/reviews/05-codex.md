## Control bars leave conditionally hidden group buttons and separators visible
- where: packages/labkit/src/controls/ControlBar.tsx:108 (ControlBar)
- scenario: Put an unconditional toggle next to a nested panel with a false showIf, or next to a separator with a false showIf. The toggle keeps the bar mounted. The hidden panel still has a popover button and the hidden separator still has a divider. Both should disappear when their condition is false.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelNode.tsx
- size: function
- cause: visibility filtering happens after group and separator nodes bypass the cell callback
- confidence: sure

## Fused bar toggles drop the sibling values their encodings need
- where: packages/labkit/src/controls/ControlBar.tsx:69 (ControlBar)
- scenario: Put two paired toggle booleans in a bar and give one an encoding that reads a sibling setting to decode its pressed state or encode its next value. The fused control reads and writes without the sibling object. The same field drawn as a standalone bar cell receives it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fused cell context omits siblings
- confidence: sure

## Compound aliases evaluate dialog conditions against saved values
- where: packages/labkit/src/controls/CompoundRow.tsx:50 (CompoundControl)
- scenario: Alias an object from an external schema into a panel. Its Detail field has a showIf tied to the object's Advanced toggle. Turn Advanced on in the draft dialog. Detail remains hidden until the draft is saved and the dialog reopened. The child controls should respond while editing.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlRow.tsx, packages/labkit/src/config/visible.ts
- size: function
- cause: external alias targets close over saved config and supply an already filtered leaf
- confidence: sure

## Matrix switches move in the wrong direction in RTL
- where: packages/labkit/src/controls/ControlMatrix.less:213 (switch thumb)
- scenario: Open a matrix in an Arabic or Hebrew interface with dir="rtl" and toggle a boolean. Off is at the physical left and on moves right, while the corresponding panel switch puts off at inline start and moves left when turned on.
- evidence: read
- severity: low
- fix:
- size: line
- cause: physical left offset and positive translation in both directions
- confidence: sure

## Matrix stories overflow narrow preview panes
- where: packages/labkit/src/controls/ControlMatrix.stories.less:6 (story frame)
- scenario: Open a matrix story in a 320px preview. The frame stays 360px wide before padded story layout is accounted for, pushing the final columns past the viewport. The sidebar-sized frame should shrink to the available space.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed width without an available-width cap
- confidence: sure

## Plain Grid opens an unwired editor for every Ease cell
- where: packages/labkit/src/controls/ControlMatrix.stories.tsx:143 (channel)
- scenario: Click the x Ease cell or the y 4 steps cell. The grid opens a dialog with an unwired-control placeholder, leaving no way to change the setting. The story supplies a summary for the custom kind but declares no renderer or dialog for its editor.
- evidence: read
- severity: low
- fix:
- size: function
- cause: custom kind is defined without an editor
- confidence: sure

## Inline bar fields give no way to return an edited automatic value to auto
- where: packages/labkit/src/controls/ControlBar.tsx:77 (ControlBar)
- scenario: Put a numeric field declared with .auto(() => 12) in an as: 'bar' group and edit it to 18. The write pins it. The inline field has no auto indicator or toggle, so the user cannot restore the resolver from that control. The same field outside the bar shows its auto state and offers the toggle.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelNode.tsx
- size: function
- cause: inline dispatch bypasses the row's auto wiring
- confidence: sure

## A disabled nested group still opens from an enabled control bar
- where: packages/labkit/src/controls/ControlBar.tsx:108 (ControlBar)
- scenario: Nest a panel with enableIf false alongside an enabled field in a bar. The nested panel's trigger remains focusable and opens the panel even though the group does not take input. The condition reaches the fields inside but should also disable the trigger for the group.
- evidence: read
- severity: low
- fix: packages/ui/src/components/PrefsBar/barNodes.tsx
- size: function
- cause: group popover nodes receive no per-path enabled state
- confidence: sure

## Files read

packages/labkit/src/controls/AutoControls.stories.tsx
packages/labkit/src/controls/CompoundRow.tsx
packages/labkit/src/controls/ControlBar.tsx
packages/labkit/src/controls/ControlMatrix.less
packages/labkit/src/controls/ControlMatrix.stories.less
packages/labkit/src/controls/ControlMatrix.stories.tsx

<!-- done: 8 findings, files read: 6 -->
