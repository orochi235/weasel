## A row Field's label and foot rules reach the labels and descriptions of controls nested inside it
- where: packages/ui/src/components/Field/Field.module.css:39 (`.row .label`), :145 (`.row.footed .below`)
- scenario: `<Field orientation="row" label="Position" group>` holding stacked controls that draw their own label (an `Input label="X"`, a stacked `Field`, a `RadioGroup` using `fieldClasses.label`). The descendant selector `.row .label` gives each inner label `flex: 1 0 auto`, meant only for the row's own label beside its control; inside a stacked control's column (or a stacked Field's `.head`) the label now grows into whatever free space the box has, pushing the value or output aside. Likewise `.row.footed .below` gives an inner stacked control's description/error `flex-basis: 100%` along its column axis. Only `.control.row .label` is reset back (`flex: 0 0 auto`); a stacked inner control isn't. Should use child combinators (`.row > .label`, `.row.footed > .below`) so the row's rules stop at its own slots.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Field/Field.module.css
- size: line
- cause: descendant combinator where a child one was meant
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

<!-- done: 1 findings, files read: 10 -->
