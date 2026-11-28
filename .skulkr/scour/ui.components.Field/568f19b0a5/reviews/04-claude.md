# Findings: ui.components.Field

## Field's `<label htmlFor>` points at a generated id the control never takes when the control has an `id` of its own, and Field offers no `id` prop to line them up
- where: packages/ui/src/components/Field/Field.tsx:59 (Field)
- scenario: `<Field label="Width"><Input id="width" /></Field>` (or `NativeInput id="w"`, `NumberField id=…`). `useFieldIds` is called without `id`, so the label renders `htmlFor="«r0»-control"`; `useFieldControl`/`useRacField` resolve the control's id as `own.id ?? taken.id`, i.e. `"width"`. The label now targets no element: clicking "Width" no longer focuses the input, and in the `Row` story's shape (`<Field orientation="row" label="Snap to grid"><NativeInput type="checkbox" id="snap" /></Field>`) clicking the label no longer toggles the checkbox. `useFieldIds` already accepts `id`; Field just never passes one and has no prop to take it. It should either take an `id` prop and hand it to `useFieldIds`, or have the label follow the id the control actually takes.
- evidence: read (Field.tsx:59,62; fieldSemantics.tsx:77; racField.ts:21; Input.tsx:70)
- severity: medium
- fix: packages/ui/src/components/Field/Field.tsx
- size: function
- cause: control's own id overrides the field's but the label keeps the generated one
- confidence: sure

## A row Field squeezes its label to zero width when its control fills the row (Input, NumberField, UnitField, Select, ComboBox)
- where: packages/ui/src/components/Field/Field.module.css:37 (`.row .label`)
- scenario: `<Field orientation="row" label="Page size" group>` holding two `UnitField`s (the `Group` story), or `<Field orientation="row" label="Name"><Input /></Field>`. The control's root carries `.control` (`width: 100%`), so it enters the row with a 100% flex basis, while `.row .label` is `flex: 1` (basis 0) with `min-width: 0`. Free space is negative, the label has nothing to shrink and nothing to grow into, so it lays out at 0 px and its text wraps word-per-line and overflows across the control. The fix that already exists for a control's own row label (`.control.row .label { flex: 0 0 auto }` plus `.control.row:not(.fit) .frame { flex: 1 1 0 }`) does not apply here, because Field's root is not `.control` and the child's root, not a `.frame`, is the flex item. Field's row label should keep its own width the same way (one rule for both row shapes). No browser test covers a row Field around a filling control.
- evidence: read (CSS reasoning; Field.module.css:37-40,46-49,57-58; fieldSlots.tsx:44-47)
- severity: medium
- fix: packages/ui/src/components/Field/Field.module.css
- size: line
- cause: row label is flex-basis 0 against a 100%-wide sibling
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
