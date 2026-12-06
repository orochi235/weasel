## The alignment story prevents the paired layout it claims to demonstrate
- where: packages/ui/src/components/Properties/Properties.metrics.stories.tsx:28 (Palette)
- scenario: Open the Align story and compare the shadow row with its neighbors. The story forces every color row to span the grid, so the alpha track has no neighbor sharing its grid row and the difference between sinking and top-aligning that pair cannot be seen.
- evidence: read
- severity: low
- fix:
- size: line
- cause: one-up packing in a paired-row example
- confidence: sure

## Changing story controls resets every edited cell in Cells
- where: packages/ui/src/components/Properties/PropertyControl.stories.tsx:20 (Cells)
- scenario: Edit X, then change a shared story arg such as disabled. The story render creates a new Line component type, remounting all five controls and restoring their initial values. The disabled controls should show the values just edited.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stateful component declared inside the story render
- confidence: sure

## A stacked auto readout changes the case of the supplied value
- where: packages/ui/src/components/Properties/PropertyAutoReadout.tsx:12 (PropertyAutoReadout)
- scenario: Use a block row with a readout value of `4px`. The readout sits inside the row label and inherits its uppercase transformation, rendering `4PX`. The same value in an inline row keeps its case. Only the word `auto` should take the label's case.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/PropertyRow.auto.css
- size: line
- cause: the value inherits the label's text transformation
- confidence: sure

## An explicit accessible name breaks label activation on a checkbox field
- where: packages/ui/src/components/Properties/PropertyField.tsx:95 (PropertyField)
- scenario: Render a checkbox field with `label="Locked"` and `name="Lock layer"`, then click the visible label. The row's `htmlFor` points to a generated ID, but `useFieldControl` drops the inherited ID when the checkbox supplies its own accessible name. With no matching ID, the label no longer toggles the checkbox.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: label target ID is supplied only as fallback naming context
- confidence: sure

## A mixed field loses its row's mixed-state cue
- where: packages/ui/src/components/Properties/PropertyField.tsx:82 (PropertyField)
- scenario: Edit a mixed Radius selection through PropertyField. The number control shows its mixed placeholder, but the row never gets `data-mixed` and its label keeps its normal or changed color. The equivalent PropertyRow with `mixed` uses the warning color, which is meant to outrank the changed cue.
- evidence: read
- severity: low
- fix:
- size: line
- cause: mixed is forwarded to the control alone
- confidence: sure

## Explicitly spanning color fields still occupy half a default group
- where: packages/ui/src/components/Properties/PropertyGroup.css:30 (default group packing)
- scenario: Render two color fields in a default PropertyGroup, with `span` on the first. Both fields occupy half a row. The default selector excludes color rows and the only group selector for `.span` requires pairs mode, so the first field's full-width request is ignored.
- evidence: read
- severity: low
- fix:
- size: line
- cause: explicit span selector scoped to pairs mode
- confidence: sure

## Block content in a group description can break hydration
- where: packages/ui/src/components/Properties/PropertyGroup.tsx:95 (PropertyGroup)
- scenario: Server-render a group with `description={<ul><li>Applies to all layers</li></ul>}`, which the ReactNode prop accepts. PropertyNote puts that list inside a paragraph. The HTML parser closes the paragraph before the list and React hydrates against a different tree.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Properties/PropertyList.tsx
- size: line
- cause: arbitrary React content rendered inside a paragraph
- confidence: sure

## Row help loses its accessible description across document or shadow boundaries
- where: packages/ui/src/components/Properties/PropertyHelp.tsx:75 (PropertyHelp)
- scenario: Mount the row inside a shadow root, or portal it into a same-origin iframe from the outer app. The control receives an `aria-describedby` ID, but the hidden description goes in the outer document body. The ID reference cannot resolve across that boundary. In the iframe case, the bare tooltip's Escape listener also listens on the outer document.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hard-coded global document instead of the cue's root
- confidence: sure

## Changing story controls resets the field edits and edit counters
- where: packages/ui/src/components/Properties/PropertyField.stories.tsx:171 (LiveAndCommitted)
- scenario: Drag Samples a few times and then change a shared story arg. Split is declared inside render, so React remounts it and both counters and the edited values reset. The same remount happens to the colors in ColorAlpha and the values in UnitsChoicesAlpha.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stateful components declared inside story renders
- confidence: sure

## The percent slider in the attached-units story cannot retain an edit
- where: packages/ui/src/components/Properties/PropertyField.stories.tsx:121 (AttachingUnits)
- scenario: Drag Mix from 65% to another value or commit a new value in its readout. It returns to 65% because its value is fixed and its change handler discards the edit. The neighboring editable examples keep their new values.
- evidence: read
- severity: low
- fix:
- size: line
- cause: constant value with a no-op change handler
- confidence: sure

## Changing story controls resets the collapse states in Collapsible
- where: packages/ui/src/components/Properties/PropertyGroup.stories.tsx:46 (Collapsible)
- scenario: Open Bevel and Aqua and then change a shared arg such as spacing. The render creates a new Sections component type, so the consumer's controlled state and Aqua's internal state both reset to folded.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stateful component declared inside the story render
- confidence: sure

## The header-slots story's remove buttons do nothing
- where: packages/ui/src/components/Properties/PropertyGroup.stories.tsx:107 (HeaderSlots)
- scenario: Activate Remove Glow by mouse or keyboard. Glow stays in the list because the button has no removal handler and the story always renders both groups.
- evidence: read
- severity: low
- fix:
- size: function
- cause: remove action has no state update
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

<!-- done: 12 findings, files read: 15 -->
