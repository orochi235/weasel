## Mixed fields omit the row's mixed-state indicator
- where: packages/ui/src/components/Properties/PropertyField.tsx:84 (PropertyField)
- scenario: Render a multi-selection's mixed Width as `<PropertyField kind="number" label="Width" mixed value={undefined} onChange={setWidth} />`. The control shows disagreement, but the containing row emits no `data-mixed` and its label misses the warning color that `PropertyRow mixed` applies. Forward the field's mixed state to the containing row as well.
- evidence: read
- severity: low
- size: line
- cause: omitted mixed prop in row assembly
- confidence: sure

## Help can announce an auto value with the value missing
- where: packages/ui/src/components/Properties/PropertyHelp.tsx:90 (PropertyHelp)
- scenario: Pass `autoValue={<FormattedRadius radius={12} />}` to in-row help, where `FormattedRadius` returns the text `12 px` from its props. The tooltip renders `auto 12 px`, but the hidden text referenced by the control's `aria-describedby` contains only `auto`. The described text should carry the same resolved value. `nodeText` reads the element's literal children and cannot extract a component's rendered output.
- evidence: read
- severity: medium
- size: design
- cause: accessible text derived from element props without a text equivalent
- confidence: sure

## Hidden React values produce an empty auto line in help
- where: packages/ui/src/components/Properties/PropertyHelp.tsx:75 (PropertyHelp)
- scenario: Render help with a description and `autoValue={isAuto && '12 px'}`. When `isAuto` is false, both the tooltip and hidden description still say `auto` with no value. The line should be omitted when the optional value draws nothing, as with `undefined`.
- evidence: read
- severity: low
- size: line
- cause: nullish checks accept non-rendering React nodes
- confidence: sure

## Disabled groups also disable the header actions that can re-enable them
- where: packages/ui/src/components/Properties/PropertyGroup.tsx:88 (PropertyGroup)
- scenario: Render `<PropertyGroup disabled={!enabled} actions={<button onClick={() => setEnabled(true)}>Enable</button>} ...>`. In React 19 the default motif spreads `MotifFrame`'s `inert` onto the entire root, so the Enable button cannot be clicked or reached by keyboard. The group already scopes its disabled state to its body, and the frame's header-slot contract preserves input to the header actions.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/MotifFrame.tsx
- size: function
- cause: inert applied to the frame root instead of its content
- confidence: sure

## Conditional group descriptions leave an empty paragraph
- where: packages/ui/src/components/Properties/PropertyGroup.tsx:95 (PropertyGroup)
- scenario: Render a group with `description={showHelp && 'Applies to fill'}` and turn `showHelp` off. The boolean produces no text, but the group still renders a `PropertyNote` paragraph and its bottom margin. A description that draws nothing should leave the same layout as an omitted description.
- evidence: read
- severity: low
- size: line
- cause: presence check accepts non-rendering React nodes
- confidence: sure

## BothLayouts shows inline rows in the Block column
- where: packages/ui/src/components/Properties/PropertyField.stories.tsx:82 (BothLayouts)
- scenario: Open BothLayouts and compare Visible, Snap, or Fill. The left column is labeled Block, but it passes no layout, so the checkbox and color variants default to inline and appear inline in both columns. The comparison should set block on its Block side, as the column heading promises. AttachedUnits also leaves its Block side implicit, but its numeric rows default to block.
- evidence: read
- severity: low
- size: line
- cause: intrinsic layout used for an explicit layout comparison
- confidence: sure

## Giving a field an accessible name breaks activation through its visible label
- where: packages/ui/src/components/Properties/PropertyField.tsx:101 (PropertyField)
- scenario: Render a checkbox field with `label="Snap"` and `name="Snap to grid"`. The row's label keeps the generated `htmlFor`, but the checkbox receives no id. `PropertyField` passes the id only to the row and `useFieldControl` skips the row's naming context when the checkbox supplies its own ARIA name. Clicking Snap therefore does not toggle the checkbox. The visible label should still target the checkbox while its explicit accessible name is preserved.
- evidence: read
- severity: medium
- size: line
- cause: generated control id inherited only through the naming context
- confidence: sure

## An id argument is assigned to multiple PropertyControl story cells
- where: packages/ui/src/components/Properties/PropertyControl.stories.tsx:32 (CellsLine)
- scenario: Give the Cells story the supported control argument `id="measurement"`. The X and Y inputs both receive that id because each spreads the same shared args, so querying or labeling the Y input by id instead resolves to X. The story should keep the ids unique when demonstrating several standalone controls.
- evidence: read
- severity: low
- size: function
- cause: one element's id forwarded to multiple sample controls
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
