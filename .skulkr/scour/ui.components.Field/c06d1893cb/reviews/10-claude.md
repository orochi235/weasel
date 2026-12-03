## A row Field's label can no longer shrink or wrap, so a long label squeezes its control to zero width
- where: packages/ui/src/components/Field/Field.module.css:39 (`.row .label`)
- scenario: `<Field orientation="row" label="Snap objects to the grid while dragging"><Input … /></Field>` in a narrow inspector panel (say 220px wide). `.row .label` is now `flex: 1 0 auto`. A zero shrink factor with an `auto` basis holds the label at its max-content width, a single unwrapped line. A `.row` without `footed` has no `flex-wrap`, and the control root is `width: 100%; min-width: 0` with the default shrink factor, so the control takes all of the overflow. It collapses to 0px, or the label runs past the row's edge. It should be wrapping the label onto more lines, or sharing the row with the control. Commit 5a0b97347c fixed the opposite case (a 0-basis label that wrapped one word per line) by removing all shrink. `flex: 1 1 auto` with a `min-width` floor (or `max-width`) would keep the label at its own width when it fits and still let it wrap when it doesn't.
- evidence: read (`git show 5a0b97347c`; the flex arithmetic is reasoned, not rendered)
- severity: medium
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

<!-- done: 1 findings, files read: 10 -->
