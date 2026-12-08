## Group spacing fails to resize the controls inside the group
- where: packages/ui/src/components/Properties/PropertyGroup.tsx:79 (PropertyGroup)
- scenario: Put a loose PropertyGroup with a text input and a select inside a tight PropertyList. The group's grid uses the loose gaps, while its controls keep the tight height and horizontal padding. The aliases used by the controls resolve on the enclosing list before they inherit into the group, so a local spacing override should rebind those aliases.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Properties/PropertyGroup.css
- size: line
- cause: inherited aliases resolve outside the spacing override
- confidence: sure

## Mixed fields omit the row's mixed label styling
- where: packages/ui/src/components/Properties/PropertyField.tsx:82 (PropertyField)
- scenario: Render a mixed Radius field for two shapes with different radii. The control shows the mixed placeholder, but the wrapper never gets data-mixed, so the label keeps its ordinary color or its changed color instead of showing the mixed warning that PropertyRow supports. The same omission affects slider rows.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: mixed state is forwarded only to the control
- confidence: sure

## A disabled control story's shared id is assigned to multiple controls
- where: packages/ui/src/components/Properties/PropertyControl.stories.tsx:81 (Disabled)
- scenario: Set the PropertyControl id argument to example in the gallery. The story spreads that id into independent X and Title fields and other controls, producing duplicate IDs. A label targeting example can then resolve to the wrong control. The Cells and Mixed stories reuse the shared argument in the same way.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: an instance-specific id is fanned out to the whole story
- confidence: sure

## Disabling a group also disables its header actions
- where: packages/ui/src/components/Properties/PropertyGroup.tsx:88 (PropertyGroup)
- scenario: Give a disabled effect group an Enable button in actions and a reorder handle in leading. The disabled flag makes MotifFrame put inert on the entire frame, so both header slots lose pointer and keyboard interaction. The Enable button cannot turn the group back on even though the header slot is supposed to stay usable.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/MotifFrame.tsx, packages/ui/src/components/MotifFrame/types.ts
- size: design
- cause: inert is applied above the body and header slots
- confidence: sure

## The Block comparison leaves checkbox and color rows inline
- where: packages/ui/src/components/Properties/PropertyField.stories.tsx:82 (BothLayouts)
- scenario: Open BothLayouts and compare the Visible checkbox or Fill color field between the Block and Inline columns. The Block column omits layout, so those kinds use their inline defaults and never show the block layout advertised by the heading. AttachedUnits makes the same omission for its Block column, but its displayed number fields default to block.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: the comparison assumes every kind defaults to block
- confidence: sure

## In-row help loses the auto value rendered by a component
- where: packages/ui/src/components/Properties/PropertyHelp.tsx:90 (PropertyHelp)
- scenario: Supply autoValue={<FormattedLength value={24} />} where FormattedLength renders “24 px” from its props. The visual tooltip shows “auto 24 px” but the control's aria-describedby text only says “auto.” The extraction follows the element's children prop and therefore misses the value the component actually renders.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: React element props are used as a substitute for rendered text
- confidence: sure

## The help stories can show a label that disagrees with the button name
- where: packages/ui/src/components/Properties/PropertyHelp.stories.tsx:15 (Default, Auto)
- scenario: Change the label argument to “Stroke width.” The button becomes “About Stroke width,” but the story still displays “Corner radius.” The visible label should follow the same argument as the help button's accessible name.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: story children hard-code a second copy of the label
- confidence: sure

## Group descriptions with block markup can fail to hydrate
- where: packages/ui/src/components/Properties/PropertyGroup.tsx:95 (PropertyGroup)
- scenario: Server-render a group with description={<ul><li>Set the size first</li></ul>}. The ReactNode prop accepts this markup, but PropertyNote places it inside a p. The browser closes the paragraph before the list, so the server DOM differs from the tree React hydrates and the group can be regenerated on the client.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/PropertyList.tsx
- size: line
- cause: unrestricted description content is wrapped in a paragraph
- confidence: sure

## Files read

packages/ui/src/components/Properties/Properties.metrics.stories.tsx
packages/ui/src/components/Properties/Properties.module.css
packages/ui/src/components/Properties/PropertyAutoReadout.stories.tsx
packages/ui/src/components/Properties/PropertyAutoReadout.tsx
packages/ui/src/components/Properties/PropertyCaption.tsx
packages/ui/src/components/Properties/PropertyControl.stories.tsx
packages/ui/src/components/Properties/PropertyField.stories.module.css
packages/ui/src/components/Properties/PropertyField.stories.tsx
packages/ui/src/components/Properties/PropertyField.tsx
packages/ui/src/components/Properties/PropertyGroup.css
packages/ui/src/components/Properties/PropertyGroup.stories.tsx
packages/ui/src/components/Properties/PropertyGroup.tsx
packages/ui/src/components/Properties/PropertyHelp.module.css
packages/ui/src/components/Properties/PropertyHelp.stories.tsx
packages/ui/src/components/Properties/PropertyHelp.tsx
<!-- done: 8 findings, files read: 15 -->
