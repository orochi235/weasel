## Enabling or disabling folding remounts the panel contents
- where: packages/ui/src/components/Properties/PropertyPanel.tsx:86 (PropertyPanel)
- scenario: A panel with a stateful child starts with collapsible=false. After the child has been edited, the caller enables collapsibility while leaving the panel open. The Fragment/provider subtree is replaced with a div wrapping the provider, which remounts the child and loses its local state and focus. Toggling the availability of folding should preserve the open body's contents.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: conditional body wrapper changes React subtree identity
- confidence: sure

## The focused fold control covers trailing header actions
- where: packages/ui/src/components/Properties/PropertyPanel.css:36 (.foldTwistyTrailing.foldTwistyQuiet)
- scenario: An open titled panel combines twisty="folded" with the trailing header Switch shown in HeaderActionsAndSelection. Tab to the hidden twisty. It becomes visible and pointer-active at the header's inline end, which is already occupied by the action. Both controls need separate targets when the twisty is visible.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/sheet.module.css
- size: function
- cause: absolute placement assumes the header's trailing edge is free
- confidence: sure

## Read-only values overflow narrow property cells without wrapping
- where: packages/ui/src/components/Properties/PropertyReadout.module.css:11 (.readout)
- scenario: Show a read-only string field containing a multiword layer name as one half of a 320px paired property list. The cell can shrink, but the readout's nowrap text still paints through the neighboring cell or past the panel edge. The whole value should be readable within its own cell.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unbounded nowrap text inside a shrinkable flex container
- confidence: sure

## Read-only values ignore the property list's field height
- where: packages/ui/src/components/Properties/PropertyReadout.module.css:7 (.readout)
- scenario: In a tight PropertyList, toggle a string PropertyField from editable to read-only. The editable field follows the 18px property field height, while the output imposes the standalone control height, making the row taller even though its value and list spacing remain the same.
- evidence: read
- severity: low
- fix:
- size: line
- cause: standalone height token bypasses the property field metric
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

<!-- done: 4 findings, files read: 11 -->
