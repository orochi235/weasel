## Field's label points `htmlFor` at a generated id the control never takes when the control has an `id` of its own
- where: packages/ui/src/components/Field/Field.tsx:61 (Field)
- scenario: `<Field label="Width"><Input id="w" /></Field>`. `useFieldControl` lets the control's own id win (`own.id ?? taken?.id`, fieldSemantics.tsx:77), so the input is `id="w"`. The label still says `htmlFor="<base>-control"`, an id no element has. Clicking the label no longer focuses the input, and the `<label for>` link is broken (the name only survives through `aria-labelledby`). The same happens for a NativeInput, Switch, Checkbox or ComboBox given an `id`. The label should follow whatever id the control ends up with, or Field should accept an `id` and hand that one down (`useFieldIds` already takes `id`, but Field never passes one).
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Field/Field.tsx, packages/ui/src/components/Field/fieldSemantics.tsx
- size: function
- cause: field id and control id decided in two places
- confidence: sure

## Clicking a Field's label around a Select opens its popover
- where: packages/ui/src/components/Field/Field.tsx:61 (Field)
- scenario: `<Field label="Font"><Select …/></Field>`. Select puts the field's id on its trigger `<Button>` (Select.tsx:172, :197), and Field's `<label htmlFor>` targets that id. A native button is a labelable element, so a click on the label sends an activation click to the trigger. React Aria's usePress treats a click with no pointer sequence before it as a virtual press and fires onPress, which opens the listbox. React Aria's own Select label avoids `for` for exactly this reason: clicking it should only focus the trigger. Field should render the label without `htmlFor` (or focus without activating) when the control is not a text input or checkbox.
- evidence: read (Select wiring); the usePress virtual-click behavior is inferred, not run
- severity: medium
- fix: packages/ui/src/components/Field/Field.tsx
- size: function
- cause: `<label for>` aimed at a button
- confidence: likely

## `output` decides whether it shows differently from the other slots: `null` or `false` still draws an empty `<output>` and a head row
- where: packages/ui/src/components/Field/Field.tsx:65 (Field)
- scenario: `<Field label="X" output={hasValue && fmt(v)}>` with `hasValue` false. `output !== undefined` is true for `false` and `null`, so an empty `<output>` element is drawn, and the stacked head is drawn even when `label` is empty too. label, description and error all go through `shows()`, which treats `null`, `false` and `''` as nothing to show; output should use it as well.
- evidence: read
- severity: low
- size: line
- cause: slot visibility decided two ways
- confidence: sure

## Files read
packages/ui/src/components/Field/Field.module.css
packages/ui/src/components/Field/Field.stories.tsx
packages/ui/src/components/Field/Field.tsx
packages/ui/src/components/Field/fieldSemantics.tsx
packages/ui/src/components/Field/fieldSize.module.css
packages/ui/src/components/Field/fieldSize.ts
packages/ui/src/components/Field/fieldSlots.tsx
packages/ui/src/components/Field/index.ts
packages/ui/src/components/Field/mixedHint.ts
packages/ui/src/components/Field/racField.ts

<!-- done: 3 findings, files read: 10 -->
