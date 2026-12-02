## A field's label points `htmlFor` at an id no element has once its control names itself
- where: packages/ui/src/components/Field/Field.tsx:64 (Field), packages/ui/src/components/Field/fieldSemantics.tsx:77-91 (useFieldControl)
- scenario: `<Field label="Size"><Input id="w" aria-label="Width" /></Field>` (or any control with `aria-label`/`aria-labelledby`/its own label). `useFieldControl` sets `naming = null`, so the control neither takes `ids.id` nor calls `claim`; the field still draws `<label htmlFor={ids.id}>`, which matches no element. Clicking the visible "Size" label focuses nothing, and the `<label>` labels nothing. It should either point at the control's own id (claim it whenever `own.id` is set, named or not) or render as a plain span when nothing takes the field's id.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Field/fieldSemantics.tsx
- size: function
- cause: claim gated on the control being unnamed
- confidence: sure

## Clicking a field's label does nothing for a non-labelable control, the documented `useFieldControl` pattern
- where: packages/ui/src/components/Field/Field.tsx:86 (focusButton)
- scenario: the docstring's own example, `<Field label="Gain"><Knob /></Field>` with `Knob` a `<div role="slider" tabIndex={0}>`, and likewise `Slider`'s thumbs: the label's `htmlFor` names a `div`, which is not labelable, so `label.control` is `null` and `focusButton` returns. A click on "Gain" leaves focus where it was, whereas for a text box or button the same click focuses the control. Focusing `document.getElementById(htmlFor)` when it is focusable would cover it.
- evidence: read
- severity: low
- size: function
- cause: only `label.control` (labelable elements) is consulted
- confidence: likely

## A kit control inside an erroring Field draws an empty error line of its own
- where: packages/ui/src/components/Field/fieldSlots.tsx:66 (FieldFoot), packages/ui/src/components/Field/racField.ts:24 (useRacField)
- scenario: `<Field label="Name" error="Required"><Input /></Field>`. `useRacField` sets `isInvalid` from the field, so the Input's own `FieldError` renders (React Aria renders it whenever the field is invalid) with no `errorMessage`, i.e. an empty `.error.below` span. In the Input's column flex it adds one `--wzl-space-2` gap below the frame, and in a `row` Input `.control.row .below { flex-basis: 100% }` wraps it onto an empty line with a row gap, before the Field's own error text. `FieldFoot` should draw `FieldError` only when `errorMessage` is given (or the control's own `invalid`), since the field draws the field's error.
- evidence: read
- severity: low
- size: line
- cause: FieldError rendered unconditionally while isInvalid comes from the outer field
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
