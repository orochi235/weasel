## An explicit control name breaks activation from the row label
- where: packages/ui/src/components/Properties/PropertyField.tsx:95 (PropertyField)
- scenario: Render a boolean checkbox field with label="Visible" and name="Layer visibility". Clicking the visible label leaves the checkbox unchanged. The row points htmlFor at a generated ID, but useFieldControl suppresses the inherited ID when the checkbox supplies its own accessible name. The checkbox should keep that name and still respond to the visible label.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Field/fieldSemantics.tsx
- size: line
- cause: label target generated independently of control ID
- confidence: sure

## Disabling a group also disables its header actions
- where: packages/ui/src/components/Properties/PropertyGroup.tsx:88 (PropertyGroup)
- scenario: Render a disabled group with a Remove button in actions, as in the HeaderSlots story with disabled turned on. The button cannot be clicked or reached by Tab because MotifFrame applies inert to the entire frame. The group's rows should be held while header actions remain available.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/MotifFrame.tsx
- size: function
- cause: body disabled state forwarded as frame-level inert
- confidence: sure

## Collapsing a group leaves its description visible
- where: packages/ui/src/components/Properties/PropertyGroup.tsx:95 (PropertyGroup)
- scenario: Set a description on a collapsible group and fold it. The fields disappear, but the description still occupies space under the heading and remains exposed to assistive technology. The description belongs to the group's contents and should fold with them.
- evidence: read
- severity: low
- fix:
- size: line
- cause: description outside the disclosure body
- confidence: sure

## A color row's span is ignored in a default-packed group
- where: packages/ui/src/components/Properties/PropertyGroup.css:30 (default group packing)
- scenario: Put a color PropertyField with span in a default PropertyGroup next to another color field. The row still occupies one column and can share its line with the other field. The group honors span only in pairs mode, although the field's span prop promises the full grid width.
- evidence: read
- severity: low
- fix:
- size: line
- cause: span selector limited to pairs packing
- confidence: sure

## A group's spacing override leaves the fields at their outer height and padding
- where: packages/ui/src/components/Properties/PropertyGroup.css:22 (groupBody)
- scenario: Nest a group with spacing="loose" in a tight PropertyList. The group's row gap becomes loose, but its number and text fields still use the list's tight height and padding. The list resolves the derived field variables on its own element, so the group body inherits those computed values despite changing the source variables.
- evidence: read
- severity: low
- fix:
- size: line
- cause: field sizing variables resolved above the group
- confidence: sure

## PropertyField omits the row's mixed-state cue
- where: packages/ui/src/components/Properties/PropertyField.tsx:82 (PropertyField)
- scenario: Render a mixed checkbox PropertyField for a multi-selection. The checkbox is indeterminate, but the label stays at its normal color. PropertyRow uses its mixed prop to expose data-mixed and apply the warning color, yet PropertyField passes mixed only to the control.
- evidence: read
- severity: low
- fix:
- size: line
- cause: mixed prop omitted from row props
- confidence: sure

## A conditionally absent auto value adds a phantom auto line to help
- where: packages/ui/src/components/Properties/PropertyHelp.tsx:75 (PropertyHelp)
- scenario: Render a described PropertyHelp with autoValue={isAuto && value} while isAuto is false. The tooltip ends with a line that says only "auto", and the control's accessible description in row mode also gains "auto". A false React child draws no value so neither description should announce one.
- evidence: read
- severity: low
- fix:
- size: line
- cause: nullish check used for ReactNode presence
- confidence: sure

## The number-units story describes a detached degree suffix that the field attaches
- where: packages/ui/src/components/Properties/Properties.metrics.stories.tsx:104 (NumberUnits)
- scenario: Open NumberUnits and inspect Angle. The story says the unit is outside the field and the border ends at the digits. NumberInput recognizes ° as an attached unit, so unitAttach.css positions the suffix inside the field border and pads the input for it. The explanation should distinguish that example from the detached px and ms units.
- evidence: read
- severity: low
- fix:
- size: line
- cause: story predates attached glyph units
- confidence: sure

## Moving the pointer off the label cancels help requested by keyboard focus
- where: packages/ui/src/components/Properties/PropertyHelp.tsx:55 (PropertyHelp)
- scenario: Tab into a described text field with the default iconless help, then move the mouse across the label and off it before the focus delay expires. The hover exit closes the tooltip and cancels the pending keyboard-open timer in useRowHelp. Help never reopens while the field stays focused, even though focus rests there beyond the configured delay.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/rowHelp.ts
- size: function
- cause: hover exit and focus dismissal share the same timer-canceling close
- confidence: sure

## A conditionally absent group description still takes up space
- where: packages/ui/src/components/Properties/PropertyGroup.tsx:95 (PropertyGroup)
- scenario: Pass description={showHelp && 'Adjust the light angle'} with showHelp false. The group renders an empty PropertyNote paragraph whose bottom margin still adds space above the rows. An absent description should leave the rows in the same position as when the prop is omitted.
- evidence: read
- severity: low
- fix:
- size: line
- cause: description guard accepts React nodes that draw nothing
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

<!-- done: 10 findings, files read: 15 -->
