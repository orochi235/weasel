## A row Field with a description or error wraps each fill-width control onto a line of its own
- where: packages/ui/src/components/Field/Field.module.css:141 (`.row.footed`)
- scenario: `<Field orientation="row" label="Page size" description="In millimeters." group><UnitField aria-label="Width" …/><UnitField aria-label="Height" …/></Field>` (the `Group` story), or a row Field with an `Input`/`Select`/`NumberField` and a `description`/`error`. `described || invalid` adds `.footed`, which turns on `flex-wrap: wrap`. Each control's root is `.control` with `width: 100%` (the `width='fill'` default), so its hypothetical main size is the whole row and the flex line breaks before it: label alone on line 1, each control on a full line beneath it. Without a description the same field puts the controls beside the label (nowrap lets them shrink). Adding a description should not move the controls; only the `.below` slots should drop to their own line, as `.control.row` handles it by giving the frame `flex: 1 1 0`.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Field/Field.module.css
- size: line
- cause: wrap enabled while children keep a 100% basis
- confidence: likely

## An empty `aria-label` counts as the control naming itself, so it drops the field's label and ends up nameless
- where: packages/ui/src/components/Field/fieldSemantics.tsx:79 (useFieldControl)
- scenario: a control forwarding `aria-label={props['aria-label'] ?? ''}`, or a consumer passing `aria-label=""`, inside `<Field label="Gain">`. `named` tests `!== undefined`, so `''` counts as a name: the field's `labelId` and `id` are withheld, `aria-label=""` is written, and the control has no accessible name, while the visible "Gain" label points at an id nothing carries. An empty label should read as no label, as `shows()` treats `''` for the field's own slots.
- evidence: read
- severity: low
- size: line
- cause: presence test instead of a non-empty test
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
