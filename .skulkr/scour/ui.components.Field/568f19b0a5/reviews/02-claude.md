## A control that names itself drops the field's description and error too, not just its name
- where: packages/ui/src/components/Field/fieldSemantics.tsx:79 (useFieldControl)
- scenario: `<Field error="You must accept the terms." description="Required to continue."><Checkbox>Accept terms</Checkbox></Field>` (Checkbox passes `labeled: children !== undefined`), or any control given an `aria-label` inside a non-group Field. `named` is true, so `taken = null`, and the field's `describedBy` and `invalid` are discarded along with its id and labelId. The checkbox gets no `aria-describedby` and no `aria-invalid`, so a screen reader never hears the error or the description the field draws right under it. Only the name should give way to the control's own label; the field's description and error still belong to its only control. The docstring's reason (a member of a compound control keeps its own name) applies to the name, and compound controls already get `FieldScope value={null}`.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Field/fieldSemantics.tsx
- size: function
- cause: one `named` switch gates name, description and invalid together
- confidence: sure

## A control with its own `id` leaves the Field's `<label htmlFor>` pointing at an id nothing has
- where: packages/ui/src/components/Field/Field.tsx:66 (Field); packages/ui/src/components/Field/fieldSemantics.tsx:82 (useFieldControl)
- scenario: `<Field label="Email"><Input id="email" /></Field>`. useFieldControl takes `own.id ?? taken.id`, so the input gets `email`, while Field renders `<label htmlFor="«r1»-control">`. Clicking the label no longer focuses the input, and the label's `for` dangles (the name still comes through `aria-labelledby`). Field accepts no `id` prop to give useFieldIds, and the control can't tell the field its id, so the two sides answer "what is the control's id" differently.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Field/Field.tsx, packages/ui/src/components/Field/fieldSemantics.tsx
- size: function
- cause: control id chosen in two places
- confidence: sure

## `output` decides "is there anything to show" differently from every other slot
- where: packages/ui/src/components/Field/Field.tsx:68 (Field)
- scenario: `<Field label="Opacity" output={dragging ? `${v}%` : null}>` or `output={showValue && text}`. `output !== undefined` is true for `null`, `false` and `''`, so Field renders an empty `<output>`, and in stacked layout `(labelEl || outputEl)` builds the `.head` row even with no label. label, description and error go through `shows()`, which treats `null`/`false`/`''` as empty.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Field/Field.tsx
- size: line
- cause: `!== undefined` used here instead of `shows()`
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
