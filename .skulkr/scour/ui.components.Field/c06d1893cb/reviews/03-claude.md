# Findings: ui.components.Field

## A control giving up its claimed id clears the label's target even when another control in the field still claims one
- where: packages/ui/src/components/Field/fieldSemantics.tsx:91 (useFieldControl)
- scenario: A non-group `Field` holds two controls, each with an id of its own (say `<ColorControls id="a">` and a conditionally rendered `<NativeInput id="b">`). Both run `claim(own.id)`, so the label's `htmlFor` follows whichever layout effect ran last. When one of them unmounts or changes its id, its cleanup calls `claim(undefined)`. The label then points at `ids.id`, which neither control has, even though the other control still holds its own id, so clicking the label focuses nothing. The claim needs to be tracked per claimant, or the cleanup should clear only its own value (`claim(prev => prev === claimed ? undefined : prev)`).
- evidence: read
- severity: low
- fix: packages/ui/src/components/Field/fieldSemantics.tsx, packages/ui/src/components/Field/Field.tsx
- size: function
- cause: unconditional claim(undefined) in the cleanup
- confidence: likely

## Field's row-layout rules reach the label and foot of any control nested inside it
- where: packages/ui/src/components/Field/Field.module.css:40 (.row .label), :145 (.row.footed .below)
- scenario: Put `<Field orientation="row" label="Size" description="…"><Input label="W" description="px" /></Field>` (a row field around a control that draws its own label and description). `.row .label` and `.row.footed .below` are descendant selectors, so the inner Input's stacked `.label` gets `flex: 1 0 auto` and its `.below` gets `flex-basis: 100%` inside a column flexbox, where that basis is a height, not a width. The inner control's layout then depends on which field is outside it. A child combinator (`.row > .label`, `.row.footed > .below`) would scope both rules to the field's own slots, the way `.control.row .label` already wins only through its extra class.
- evidence: read
- severity: low
- size: line
- cause: descendant combinator where a child combinator was meant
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
