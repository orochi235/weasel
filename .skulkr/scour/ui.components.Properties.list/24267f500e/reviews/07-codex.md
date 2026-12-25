## Enabling or disabling folding resets the panel's controls
- where: packages/ui/src/components/Properties/PropertyPanel.tsx:86 (PropertyPanel)
- scenario: Render a panel with a locally stateful child, edit the child, then set collapsible from false to true while leaving the panel open. The child moves from the motif body into a new div, so React remounts it and discards its state. The same reset happens when disabling folding. Changing whether the title can fold should preserve the still-visible controls.
- evidence: read
- severity: medium
- size: function
- cause: conditional body wrapper
- confidence: sure

## The keyboard-revealed disclosure covers the panel's header action
- where: packages/ui/src/components/Properties/PropertyPanel.css:37 (.foldTwistyTrailing.foldTwistyQuiet)
- scenario: Give an open, collapsible sheet panel twisty="folded" and put a Switch in actions as in the header-actions example. Tab from the switch to the disclosure. The disclosure appears at the header's inline end, over the switch already occupying that position. The newly visible focus target needs a position distinct from the switch.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Properties/PropertyPanel.tsx, packages/ui/src/components/MotifFrame/motifs/sheet.module.css
- size: function
- cause: absolute positioning ignores header actions
- confidence: sure

## Read-only rows ignore the list's field height
- where: packages/ui/src/components/Properties/PropertyReadout.module.css:7 (.readout)
- scenario: Place an editable number field and a read-only number field in the same tight property list. The editable control takes the list's 18px field height, while the readout retains the standalone control's minimum block size. Switching a field to read-only changes its height even though it is supposed to occupy the control's place at the control's height.
- evidence: read
- severity: low
- size: line
- cause: standalone height token bypasses field metrics
- confidence: sure

## Long read-only values overflow their paired cells
- where: packages/ui/src/components/Properties/PropertyReadout.module.css:11 (.readout)
- scenario: In a paired sidebar list, show a read-only string field with a multiword document name next to a second field. The first cell can shrink to the column width, but its text is forced to stay on one line and is neither clipped nor wrapped by the readout. The text can paint across the gap into the neighboring cell instead of staying in its own column.
- evidence: read
- severity: medium
- size: line
- cause: unbounded nowrap readout
- confidence: likely

## The panel gallery exposes controls that its fixed examples ignore
- where: packages/ui/src/components/Properties/PropertyPanel.stories.tsx:231 (Stances)
- scenario: In Forge, open Stances, Sidebar, or TintList and change the inherited Width, Pack, or Title controls. These stories receive the same control metadata and default values as Default, but their render functions consume no args, so the displayed values change without updating the example. Fixed examples should hide the controls they do not support.
- evidence: read
- severity: low
- size: function
- cause: shared controls on fixed-render stories
- confidence: sure

## Files read
packages/ui/src/components/Properties/PropertyList.css
packages/ui/src/components/Properties/PropertyList.stories.module.css
packages/ui/src/components/Properties/PropertyList.stories.tsx
packages/ui/src/components/Properties/PropertyList.tsx
packages/ui/src/components/Properties/PropertyNote.stories.tsx
packages/ui/src/components/Properties/PropertyPanel.css
packages/ui/src/components/Properties/PropertyPanel.stance.css
packages/ui/src/components/Properties/PropertyPanel.stories.module.css
packages/ui/src/components/Properties/PropertyPanel.stories.tsx
packages/ui/src/components/Properties/PropertyPanel.tsx
packages/ui/src/components/Properties/PropertyReadout.module.css

<!-- done: 5 findings, files read: 11 -->
