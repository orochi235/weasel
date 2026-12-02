## A single-control Field whose control names itself leaves its `<label for>` pointing at an id no element carries
- where: packages/ui/src/components/Field/fieldSemantics.tsx:77 (useFieldControl), packages/ui/src/components/Field/Field.tsx:63 (Field)
- scenario: `<Field label="Gain"><Knob aria-label="Trim" /></Field>` (the case Field.test.tsx:46 renders), or `<Field label="Width"><Input label="W" /></Field>`. `named` is true, so `naming` is null: the control takes no field id and `claim` is never called, yet Field still renders `<label htmlFor={ids.id}>` with the generated `…-control` id. No element has that id, so the visible label is linked to nothing and clicking it does nothing. When the control also has its own `id`, the claim is skipped for the same reason, so the label doesn't point at it either. The fix is either for a self-naming control to still claim its id, or for Field to drop `htmlFor` when nothing took the id.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Field/fieldSemantics.tsx, packages/ui/src/components/Field/Field.tsx
- size: function
- cause: claim gated on `naming`, not on the field
- confidence: sure

## Clicking a Field's label does nothing for a control that isn't a labelable element, including the hook's own documented example
- where: packages/ui/src/components/Field/Field.tsx:91 (focusButton)
- scenario: the `useFieldControl` docstring's `Knob` (`<div role="slider" tabIndex={0}>`) inside `<Field label="Gain">` takes the field's id, and the label renders `htmlFor` pointing at it. `HTMLLabelElement.control` only resolves labelable elements (input, button, select, textarea, meter, output, progress), so for the div it is `null`. `focusButton` returns early, there is no native activation, and the label click never focuses the slider. A text box would get focus from the same click. The same goes for any custom `role=` control built on the hook. The fix is to fall back to `document.getElementById(htmlFor)` and focus it when it is focusable.
- evidence: read
- severity: low
- size: function
- cause: relies on `label.control`, which ignores non-labelable elements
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
