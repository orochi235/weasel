## Giving a field an explicit accessible name breaks its visible label's click behavior
- where: packages/ui/src/components/Properties/PropertyField.tsx:94 (PropertyField)
- scenario: Render a checkbox with label="Visible" and name="Layer visibility". The row's htmlFor points to a generated ID, but the checkbox's useFieldControl skips the inherited ID when given aria-label. Clicking the visible label fails to toggle the checkbox.
- evidence: read
- severity: medium
- size: line
- cause: explicit accessible naming suppresses the inherited control ID
- confidence: sure

## Changing a story argument resets the standalone controls to their initial values
- where: packages/ui/src/components/Properties/PropertyControl.stories.tsx:20 (Cells.render)
- scenario: Edit X or toggle Bold in Cells, then change a shared argument such as disabled. The story render creates a new Line component type, remounting all the controls and discarding the edits when the argument should only update their props.
- evidence: read
- severity: low
- size: function
- cause: stateful component declared inside story render
- confidence: sure

## Changing a story argument resets field values and the edit counters
- where: packages/ui/src/components/Properties/PropertyField.stories.tsx:171 (LiveAndCommitted.render)
- scenario: Drag Samples until both counters increment, then change a shared argument such as disabled. Split remounts and resets both counters and the value. ColorAlpha and UnitsChoicesAlpha also remount their stateful children on argument updates.
- evidence: read
- severity: low
- size: function
- cause: stateful components declared inside story renders
- confidence: sure

## Changing a story argument discards the remembered collapse state
- where: packages/ui/src/components/Properties/PropertyGroup.stories.tsx:46 (Collapsible.render)
- scenario: Open Bevel, then change a story argument such as spacing. The new Sections component type remounts, so Bevel closes again even though the story demonstrates the consumer remembering its sections.
- evidence: read
- severity: low
- size: function
- cause: stateful component declared inside story render
- confidence: sure

## Group spacing changes the gaps but leaves controls at the outer list's height
- where: packages/ui/src/components/Properties/PropertyGroup.css:22 (.groupBody)
- scenario: Put a loose PropertyGroup with a string field inside a tight PropertyList. The group gets loose padding and grid gaps, but the input still uses the tight list's 18px field height instead of 24px. The list resolves --wzl-field-h and --wzl-field-pad-x on itself, and the group never resolves those aliases against its local spacing tokens.
- evidence: read
- severity: medium
- size: line
- cause: field sizing aliases resolve before the group's cascade override
- confidence: sure

## Mixed fields lose the row's warning state
- where: packages/ui/src/components/Properties/PropertyField.tsx:82 (PropertyField)
- scenario: Render a mixed Opacity slider, or mark a changed Radius field as mixed after multiselect. The control switches to its mixed presentation but the label stays ordinary or retains the changed color. PropertyRow has a mixed prop for the warning label, which PropertyField leaves at false.
- evidence: read
- severity: low
- size: line
- cause: mixed flag forwarded to the control only
- confidence: sure

## Pressing Escape can close row help and have it reopen immediately
- where: packages/ui/src/components/Properties/PropertyHelp.tsx:56 (PropertyHelp)
- scenario: Tab to a described field, hover its label before the keyboard-help delay expires, then press Escape. The hover opens the tooltip and Escape closes it, but the pending focus timer still fires and reopens it without another hover or focus event.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/rowHelp.ts
- size: function
- cause: Escape dismissal leaves the pending focus-open timer armed
- confidence: sure

## In-row help adds a portal during hydration that the server never rendered
- where: packages/ui/src/components/Properties/PropertyHelp.tsx:73 (PropertyHelp)
- scenario: Server-render a PropertyField with a description and hydrate it in the browser. The server returns no description span, while the first browser render creates a portal with one. React attempts to hydrate that span and reports a mismatch, falling back to client rendering for the affected boundary.
- evidence: read
- severity: medium
- size: function
- cause: browser-only portal rendered before hydration completes
- confidence: likely

## A conditionally absent group description still adds a blank paragraph
- where: packages/ui/src/components/Properties/PropertyGroup.tsx:95 (PropertyGroup)
- scenario: Pass description={showHelp && 'How the light falls'} with showHelp false, or pass null. The group still renders a PropertyNote paragraph and its bottom margin, leaving a blank gap where the absent note should reserve no space.
- evidence: read
- severity: low
- size: line
- cause: description guard treats empty React nodes as drawn content
- confidence: sure

## The header-slot story's Remove buttons cannot remove a group
- where: packages/ui/src/components/Properties/PropertyGroup.stories.tsx:107 (HeaderSlots.render)
- scenario: Activate Remove Glow in the Effects story. The button is enabled and announces a remove action, but Glow remains because the button has no handler and the groups are rendered from a fixed array.
- evidence: read
- severity: low
- size: function
- cause: remove action has no state or handler
- confidence: sure

## Changing the help story's label leaves the old visible label on screen
- where: packages/ui/src/components/Properties/PropertyHelp.stories.tsx:15 (Default.render)
- scenario: Set the story's label arg to Edge softness. The button is named About Edge softness while the text beside it still reads Corner radius. The Auto story has the same hardcoded child.
- evidence: read
- severity: low
- size: line
- cause: visible label ignores the label argument
- confidence: sure

## A rich group description can produce invalid paragraph nesting
- where: packages/ui/src/components/Properties/PropertyGroup.tsx:95 (PropertyGroup)
- scenario: Pass description={<ul><li>Choose a fill.</li></ul>}, which the ReactNode prop accepts. PropertyNote puts the list inside a paragraph. When rendered to HTML, the browser closes the paragraph before the list, so the parsed structure differs from the React tree and hydration can fail.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/PropertyList.tsx
- size: line
- cause: arbitrary description content inserted into a phrasing-only paragraph
- confidence: sure

## The alignment story never pairs the rows whose bottom edges it claims to compare
- where: packages/ui/src/components/Properties/Properties.metrics.stories.tsx:28 (Palette)
- scenario: Open Align and look for the taller alpha row beside a shorter row. Every list uses pack="one-up", placing each swatch on a separate grid row. The story can show alignment within a row, but cannot show the neighboring-row bottom alignment described in its comment.
- evidence: read
- severity: low
- size: line
- cause: one-up packing removes the pair under comparison
- confidence: sure

## The attached-units story's Mix slider discards edits on commit
- where: packages/ui/src/components/Properties/PropertyField.stories.tsx:121 (AttachingUnits)
- scenario: Drag Mix away from 65% or type a different percentage. The slider appears editable and can preview a drag, but it returns to 65% on commit because the value is fixed and the change handler discards the edit.
- evidence: read
- severity: low
- size: line
- cause: enabled example uses a constant controlled value and no-op commit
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

<!-- done: 14 findings, files read: 15 -->
