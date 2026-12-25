## Ghost fields retain the frame’s resting bevel
- where: packages/ui/src/components/NumberField/NumberField.module.css:83 (.ghost)
- scenario: Render a ghost NumberField under a theme that defines a visible `--wzl-bevel-sunken`. The unfocused field still draws the shared frame’s inset box shadow around the readout. The ghost treatment promises a boxless resting field.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the ghost overrides the focus shadow only
- confidence: sure

## NumberField submits values while disabled for a reason
- where: packages/ui/src/components/NumberField/NumberField.tsx:120 (NumberField)
- scenario: Put a named field with `defaultValue={3}`, `disabled` and `disabledReason="Locked"` in a form. The hold translates the disabled field to React Aria read-only so it can explain its reason. The hidden input stays enabled and FormData contains 3. The same disabled field without a reason, and UnitField with a reason, omit the value.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: submission checks the React Aria focus treatment instead of the control's access state
- confidence: sure

## NumberField can reset to a mixed placeholder after mixed mode clears
- where: packages/ui/src/components/NumberField/NumberField.tsx:99 (NumberField)
- scenario: Mount a named uncontrolled field inside a form with `defaultValue={5}` and `mixed`. Turn off mixed, edit the field to 7, and reset the form. React Aria captured NaN as its reset value at mount and the wrapper never supplies the declared default. Reset empties the field instead of restoring 5.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the temporary mixed value becomes the form's reset baseline
- confidence: sure

## UnitField requests a keypad that cannot enter documented relative edits
- where: packages/ui/src/components/NumberField/UnitField.tsx:279 (keypadReads)
- scenario: Open a nonnegative count field with `minValue={0}` on a phone with a digits-only decimal keyboard. The field accepts `+=2` as a change from its current value with or without `onOffset`, but without that callback it requests a keyboard that cannot type the operators.
- evidence: read
- severity: low
- fix:
- size: design
- cause: keypad choice treats a callback as the switch for relative syntax
- confidence: sure

## Trackpad step count depends on how the browser groups wheel deltas
- where: packages/ui/src/components/NumberField/UnitField.tsx:311 (useWheelSteps)
- scenario: With an unbounded focused field, scroll 96 pixels as four 24-pixel events or three 32-pixel events. The first produces two steps and the second produces one. Both inputs cover two 48-pixel thresholds and neither requires more than one step in any event. The 16-pixel remainder from the second event in the latter sequence is discarded.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the wheel clears the entire accumulator at each threshold crossing
- confidence: sure

## External form receives NumberField data without validating the field
- where: packages/ui/src/components/NumberField/NumberField.tsx:111 (NumberField)
- scenario: Put an empty `<NumberField name="width" form="settings" required />` beside the form with id `settings`. The hidden input belongs to that form and submits an empty width. The actual required input has no `form` attribute and does not block submission. The form's reset also misses the field because React Aria registers the reset listener through the visible input's form owner.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: only the hidden input is associated with the explicit form owner
- confidence: sure

## Files read
packages/ui/src/components/NumberField/NumberField.module.css
packages/ui/src/components/NumberField/NumberField.stories.module.css
packages/ui/src/components/NumberField/NumberField.stories.tsx
packages/ui/src/components/NumberField/NumberField.tsx
packages/ui/src/components/NumberField/Steppers.tsx
packages/ui/src/components/NumberField/UnitField.stories.tsx
packages/ui/src/components/NumberField/UnitField.tsx

<!-- done: 6 findings, files read: 7 -->
