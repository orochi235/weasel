# Findings: ui.components.Field

## An empty array (or empty fragment) in `error` marks the field invalid and draws an empty error
- where: packages/ui/src/components/Field/fieldSemantics.tsx:133 (shows)
- scenario: `<Field label="Name" error={issues.map((i) => <div key={i}>{i}</div>)}>` with `issues = []`. React draws nothing for `[]`, but `shows([])` is true, so `Field` sets `data-invalid`, `useFieldIds` hands out `invalid: true`, the control gets `aria-invalid` (and `isInvalid` through `useRacField`, which paints the frame red), and `aria-describedby` names an empty span. The same for `description={[]}` (an empty description span, a `footed` row) and `label={[]}` (the control is `aria-labelledby` an empty label and loses its name). Should treat an empty array like `''`, `null` and booleans, which the comment says it does because "React draws nothing" for them.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Field/fieldSemantics.tsx
- size: line
- cause: `shows` misses empty arrays
- confidence: sure

## A group Field's error marks none of its controls invalid
- where: packages/ui/src/components/Field/Field.tsx:69 (Field)
- scenario: `<Field label="Page size" group error="Too large"><UnitField aria-label="Width" …/><UnitField aria-label="Height" …/></Field>`. The root gets `data-invalid`, but the scope is `null`, so neither control gets `aria-invalid`/`isInvalid`, and `.control[data-invalid] .frame` needs `data-invalid` on the control's own root, so no frame turns red. The same error on a one-control Field reddens the frame and sets `aria-invalid`. The two paths answer "does a field's error mark its control invalid" differently, and a group's error shows only as text.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Field/Field.tsx, packages/ui/src/components/Field/Field.module.css
- size: function
- cause: group scope drops `invalid` along with the naming
- confidence: likely

## A row Field's long label can't wrap or shrink, so it overflows a narrow row
- where: packages/ui/src/components/Field/Field.module.css:40 (.row .label)
- scenario: a `<Field orientation="row" label="Snap new shapes to the document grid">` holding a checkbox, in a narrow inspector panel. The row has no `flex-wrap` unless it is `footed`, and the label is `flex: 1 0 auto`: its basis is its max-content width and it can't shrink, so it stays one line and pushes the checkbox past the field's edge instead of wrapping its text. It should be able to shrink down to its min-content width (`flex-shrink: 1`, or a basis of `min-content`).
- evidence: read
- severity: low
- fix: packages/ui/src/components/Field/Field.module.css
- size: line
- cause: flex-shrink 0 on a max-content basis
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

<!-- done: 3 findings, files read: 10 -->
