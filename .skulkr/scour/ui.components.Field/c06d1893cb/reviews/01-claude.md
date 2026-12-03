## A row Field with a description or error drops a fill-width control onto a line below its label
- where: packages/ui/src/components/Field/Field.module.css:141 (`.row.footed`)
- scenario: `<Field orientation="row" label="Name" description="…"><Input /></Field>` (or Select, NumberField, UnitField, ComboBox). Those controls' root wears `.control`, which sets `width: 100%`, and keeps the default `flex: 0 1 auto`, so its flex base size is the whole row. `.row.footed` turns on `flex-wrap: wrap`, and lines are broken on base sizes before shrinking: label (`flex: 1 0 auto`) plus a 100%-based control overflow, so the control wraps onto its own line under the label. Without a description the row doesn't wrap and the control shrinks in beside the label, so adding a description changes where the control sits. The `Group` story in Field.stories.tsx (row + description + two `UnitField`s) puts each UnitField on a line of its own. What should happen: only the description and error drop, as the rule's comment says. The control stays beside the label, the way `.control.row:not(.fit) .frame { flex: 1 1 0 }` handles the same case inside a control's own row.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Field/Field.module.css
- size: line
- cause: wrap plus 100% flex basis on the child control
- confidence: likely

## A Field's label click does nothing for a control that isn't a labelable element (Slider, custom `role` controls)
- where: packages/ui/src/components/Field/Field.tsx:65 (`Field` label `htmlFor`) and :87 (`focusButton`)
- scenario: `<Field label="Opacity"><Slider … /></Field>`, the docstring's and README's own example. The label renders `htmlFor={ids.id}`, but `SliderThumb` (`thumbName`) never puts the field's `id` on the thumb, so the `for` points at no element and clicking "Opacity" neither focuses nor moves anything. The `useFieldControl` docstring's `Knob` example (`<div role="slider" {...useFieldControl(props)}>`) does take the id, but a `div` isn't labelable, so `label.control` is null and `focusButton` returns. In both cases a click on the label does nothing, while `focusButton`'s doc says "a click on a field's label only focuses its control". What should happen: the label click focuses the control's focusable element for any control the field names, either by falling back to `document.getElementById(htmlFor)?.focus()` or by having `Slider` take the id.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Field/Field.tsx, packages/ui/src/components/Slider/SliderThumb.tsx
- size: function
- cause: label focus relies on native labelable `control`
- confidence: likely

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

<!-- done: 2 findings, files read: 10 -->
