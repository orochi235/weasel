## `shows()` counts an empty array as content, so an empty error list marks the field invalid
- where: packages/ui/src/components/Field/fieldSemantics.tsx:133 (shows)
- scenario: `<Field label="Name" error={errors.map((e) => <div key={e}>{e}</div>)}>` with `errors = []` → `shows([])` is true, so `useFieldIds` mints an error id, `invalid` is true, the control gets `aria-invalid` (and through `useRacField`, `isInvalid`, so its frame turns red), the root gets `data-invalid`, and an empty `.error` span is drawn and named in `aria-describedby`. React draws nothing for `[]`, so the field should read as valid; the same holds for `description={[]}` (an empty description span referenced by `aria-describedby`, and `footed` set).
- evidence: read
- severity: low
- fix: packages/ui/src/components/Field/fieldSemantics.tsx
- size: line
- cause: emptiness test misses empty arrays
- confidence: sure

## A Field's label points at an id nothing takes when its control names itself
- where: packages/ui/src/components/Field/Field.tsx:65 (Field)
- scenario: `<Field label="Width"><UnitField aria-label="Width (mm)" … /></Field>` (non-group). `useFieldControl` sees the control as named, sets `naming = null`, so it neither takes `ids.id` nor calls `claim`; the Field still renders `<label htmlFor={ids.id}>` and `id={labelId}` that no element references. Clicking the visible label does nothing and the label names nothing, with no warning; the field should either fall back to `group`-style span semantics or have the control claim its own id so the label still focuses it.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Field/fieldSemantics.tsx
- size: function
- cause: claim made only by unnamed controls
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
