## A `group` field's `error` marks nothing invalid, to assistive tech or on screen
- where: packages/ui/src/components/Field/Field.tsx:63 (Field)
- scenario: `<Field label="Page size" group error="Too wide"><UnitField aria-label="Width" …/><UnitField aria-label="Height" …/></Field>`. `scope` is `null`, so neither UnitField gets `aria-invalid`/`isInvalid`; the group `div` gets only `data-invalid`, and `role="group"` gets no `aria-invalid`. No stylesheet reads `data-invalid` on a `.field` root: the only rule is `.control[data-invalid] .frame` (Field.module.css:105), and Field's root never carries `.control`. The error is read as a description, but no control or frame shows invalid. The prop's own doc says the error "describes and marks invalid". The same `data-invalid` on a non-group Field's root is equally dead, since its control has to mark itself.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Field/Field.tsx, packages/ui/src/components/Field/Field.module.css
- size: function
- cause: group scope hands down nothing, including `invalid`
- confidence: sure

## A field's label points at an id nothing carries when its control names itself
- where: packages/ui/src/components/Field/Field.tsx:60 (Field), packages/ui/src/components/Field/fieldSemantics.tsx:79 (useFieldControl)
- scenario: `<Field label="Snap"><Checkbox>Snap to grid</Checkbox></Field>`, or any control with its own `aria-label` and no `id`. `useFieldControl` sets `naming = null`, so the control takes no id and never claims one. The field's `<label htmlFor={claimed ?? ids.id}>` still names `${base}-control`, which no element has. Clicking the visible label does nothing, and the label is tied to no element. If the control has its own `id`, it never claims it (claiming needs `naming`), so the label points at the wrong id even though the right one is in the DOM.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Field/fieldSemantics.tsx, packages/ui/src/components/Field/Field.tsx
- size: function
- cause: the claim is gated on the control taking the field's name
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

<!-- done: 2 findings, files read: 10 -->
