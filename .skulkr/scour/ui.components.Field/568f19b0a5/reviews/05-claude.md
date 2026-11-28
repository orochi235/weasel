## A row Field holding a fill-width control collapses its label to zero width, or wraps into a stack
- where: packages/ui/src/components/Field/Field.module.css:38 (`.row .label`), with `.control` at :47
- scenario: `<Field orientation="row" label="Width"><Input /></Field>` (or `NumberField`/`UnitField`/`Select`, whose roots get `.control` → `width: 100%`). The label is `flex: 1` (basis 0, `min-width: 0`) and the control's basis is 100% of the row. Without description/error (no wrap), free space is negative, the label's basis is 0 so it can't shrink further and gets 0 width; its text overflows over the control. With description/error (`.footed` → `flex-wrap: wrap`), the label alone fills line 1 and each control wraps to its own line, so the story `Group` (row, two `UnitField`s, a description) renders as a stack: label, Width, Height, description. Expected: label at its own width beside the control(s), as `.control.row` does for a control's own label (`flex: 0 0 auto`, frame `flex: 1 1 0`).
- evidence: read (CSS flex reasoning, not rendered)
- severity: medium
- fix: packages/ui/src/components/Field/Field.module.css
- size: line
- cause: row label given basis 0 beside children with 100% basis
- confidence: likely

## A control's own `id` breaks the Field label's click-to-focus
- where: packages/ui/src/components/Field/fieldSemantics.tsx:81 (useFieldControl), packages/ui/src/components/Field/Field.tsx:61 (Field)
- scenario: `<Field label="Width"><Input id="width" /></Field>`. `useFieldControl` keeps `own.id` ("width") over the field's generated id, but `Field` always renders `<label htmlFor={ids.id}>` with the generated `…-control` id (Field takes no `id` prop and never learns the control's). The label points at an element that does not exist: clicking it no longer focuses the input, and `getByLabelText`-style association via `for` fails (the name still arrives through `aria-labelledby`). Expected: the label's `for` follows the id the control actually took, or Field accepts an `id`.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Field/Field.tsx, packages/ui/src/components/Field/fieldSemantics.tsx
- size: function
- cause: two owners of the control id; field never sees the control's
- confidence: sure

## `output={null}` or `output={false}` still renders an empty `<output>` in the header
- where: packages/ui/src/components/Field/Field.tsx:65 (Field)
- scenario: a caller passing `output={showValue ? text : null}` gets an empty `<output>` element; in stacked orientation `(labelEl || outputEl)` is truthy so the `.head` row is drawn even with no label, and in row orientation an empty flex item adds a `gap`. Label, description and error decide "has anything to show" through `shows()`, which treats `null`/`false`/`''` as empty; `output` alone uses `!== undefined`, so the same question is answered two ways.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Field/Field.tsx
- size: line
- cause: output bypasses `shows()`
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
