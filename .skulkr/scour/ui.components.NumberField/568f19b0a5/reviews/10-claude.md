## UnitField steps its value on modified keys meant for text editing (Shift+Home, Cmd+ArrowUp), unlike NumberField
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:132 (fieldKey)
- scenario: a UnitField with `minValue={0}` holds `12`; the user presses Shift+Home to select the text before the caret (or Cmd+ArrowUp / Alt+ArrowUp on macOS to move the caret, Ctrl+Home elsewhere). `fieldKey` passes `e.key` to `spin` with no modifier check, and `spinKey` only looks at the key name, so the value jumps to 0 (or steps by one) and commits through `onChange`; the selection never happens. React Aria's spin button, which `NumberField` uses, ignores keys with Ctrl, Meta, Shift or Alt held, so the two number fields answer the same keystroke differently. It should leave modified keys to the text input.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/useUnitTyping.ts
- size: line
- cause: no modifier check before spin
- confidence: sure

## UnitField's wheel handler steps the value and swallows a trackpad pinch-zoom
- where: packages/ui/src/components/NumberField/UnitField.tsx:252 (useWheelSteps)
- scenario: with the field focused, the user pinches on a trackpad (the browser delivers it as `wheel` with `ctrlKey` set) or Ctrl+scrolls to zoom. `onWheel` checks only focus and `deltaY`, so each zoom event steps the value, commits through `onChange`, and `preventDefault` blocks the zoom. React Aria's scroll-wheel stepping, which `NumberField` uses, returns early on `ctrlKey` for this reason. It should ignore wheel events with `ctrlKey` set.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/UnitField.tsx
- size: line
- cause: no ctrlKey check in wheel handler
- confidence: likely

## A NumberField disabled with a reason dims its steppers twice
- where: packages/ui/src/components/NumberField/NumberField.module.css:76 (.frame[data-disabled] .stepper:disabled)
- scenario: `<NumberField disabled disabledReason="…">` becomes React Aria read-only with `data-held="disabled"` on the root (`racHold`). Field.module.css dims the frame to 0.5 through `.field[data-held='disabled'] .frame`, and React Aria disables the read-only field's stepper buttons, so `.stepper:disabled` sets them to 0.4 too. The rule that undoes the stepper's own dimming inside a dimmed frame matches only `.frame[data-disabled]`, which the Group gets only for `isDisabled`, so the steppers end up at 0.2 while the input reads at 0.5. UnitField marks its frame `data-disabled` in that same state, so it is not affected. The undo rule should also match a frame under `.field[data-held='disabled']` (and `.field[data-disabled]`).
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/NumberField.module.css
- size: line
- cause: override selector misses the held state
- confidence: likely

## Files read
packages/ui/src/components/NumberField/NumberField.module.css
packages/ui/src/components/NumberField/NumberField.stories.module.css
packages/ui/src/components/NumberField/NumberField.stories.tsx
packages/ui/src/components/NumberField/NumberField.tsx
packages/ui/src/components/NumberField/Steppers.tsx
packages/ui/src/components/NumberField/UnitField.stories.tsx
packages/ui/src/components/NumberField/UnitField.tsx
packages/ui/src/components/NumberField/index.ts
packages/ui/src/components/NumberField/useStepRepeat.ts
packages/ui/src/components/NumberField/useUnitTyping.ts

<!-- done: 3 findings, files read: 10 -->
