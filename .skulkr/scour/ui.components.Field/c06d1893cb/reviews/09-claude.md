## useRacField drops a control's explicit `invalid={false}`, so React Aria's own validation takes over
- where: packages/ui/src/components/Field/racField.ts:24 (useRacField)
- scenario: a control rendered `<Input invalid={false} validate={…} />` (or `invalid={hasError}` with `hasError` false) outside an erroring Field: `own.invalid || attrs['aria-invalid']` is `false || undefined` → `undefined`, so `isInvalid` is never passed. React Aria treats `isInvalid: false` as controlled-valid and `undefined` as uncontrolled, so the caller's "this value is valid" is lost and `validate`/native constraint errors still show and mark the field invalid. The field's error should override `false` (as documented), but without one `false` should reach React Aria.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Field/racField.ts
- size: line
- cause: `||` collapses false to undefined
- confidence: likely

## README says a self-naming control takes nothing from the field; useFieldControl still gives it the field's description, error and aria-invalid
- where: packages/ui/src/components/Field/fieldSemantics.tsx:79 (useFieldControl)
- scenario: README "Fields, names and focus" says a control that names itself (`aria-label`, `aria-labelledby`, or its own label) "takes nothing from the field". The code (and its own docstring) keeps the field's `describedBy` and `invalid` for such a control: `<Field description="…" error="…"><Knob aria-label="Gain" /></Field>` gets `aria-describedby` and `aria-invalid`. A consumer reading the README would expect no description and add their own, describing it twice. The README should say only the name and id are left alone.
- evidence: read
- severity: low
- fix: packages/ui/README.md
- size: line
- cause: README out of step with the merge rule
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
