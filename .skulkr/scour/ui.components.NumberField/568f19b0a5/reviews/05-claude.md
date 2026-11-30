## UnitField steps once per wheel event, so a trackpad swipe takes dozens of steps
- where: packages/ui/src/components/NumberField/UnitField.tsx:247 (useWheelSteps)
- scenario: focus a UnitField on a Mac and give the trackpad a short two-finger swipe. The browser sends a stream of small-delta wheel events (deltaY of 1 to 10 px, about 60 a second, plus momentum). Each event with `deltaY !== 0` runs one `spin`, which calls `onChange`, so one swipe moves the value 20 to 50 steps. The prop doc says "What … a wheel notch adds", and the repo counts a line-mode wheel as 16 px (`WHEEL_LINE_PX`, `@weasel-js/ui-input`). The handler should add up `deltaY`, normalized by `deltaMode`, and take one step per notch's worth.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/UnitField.tsx
- size: function
- cause: no delta accumulation; each event counts as a notch
- confidence: likely

## A NumberField disabled for a reason dims its steppers twice
- where: packages/ui/src/components/NumberField/NumberField.module.css:76 (`.frame[data-disabled] .stepper:disabled`)
- scenario: `<NumberField disabled disabledReason="…">` is reachable, so `racHold` gives React Aria `isReadOnly` and puts `data-held='disabled'` on the root, not `isDisabled`. Field.module.css dims the frame (`.field[data-held='disabled'] .frame`: opacity 0.5 plus `--wzl-disabled-filter`). React Aria disables the increment and decrement buttons on a read-only field, so `.stepper:disabled` applies opacity 0.4 and the filter again. The override that restores the steppers' opacity matches only `.frame[data-disabled]`, and the Group carries no `data-disabled` without `isDisabled`. The steppers end up at 0.2 opacity with the filter applied twice, against the rule's comment "A disabled field dims at its frame, steppers included". UnitField marks its frame `data-disabled` for both kinds of disabled, so only NumberField does this.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/NumberField.module.css
- size: line
- cause: override selector misses the `data-held='disabled'` state
- confidence: likely

## UnitField's `required` never stops a form from submitting it empty, unlike NumberField's
- where: packages/ui/src/components/NumberField/UnitField.tsx:201 (UnitFieldBody, `aria-required`)
- scenario: put `<UnitField required name="w" value={NaN} …/>` in a `<form>` and submit. The visible input gets only `aria-required`, and the submitted `<input type="hidden">` cannot be required, so the form submits `w=` with no validation message. `NumberField required` becomes React Aria's `isRequired`, which uses native validation by default, and blocks the submit. `FieldStateProps.required` promises "A value is needed before the form submits", so the two fields answer the same prop differently.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/UnitField.tsx
- size: line
- cause: required only announced, not enforced
- confidence: likely

## `onClear` checks the live value, not where typing began, so it fires for a field that started empty
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:104 (leave)
- scenario: a UnitField starts at NaN, and its caller passes `onInput` and `onClear` and holds the live value, as `onInput`'s doc suggests. The user types `5`, so `onInput(5)` runs and the caller's `value` becomes 5. They delete it and blur. `leave` tests `!Number.isNaN(value)`, which is true now, and calls `onClear`, which the doc rules out: "Not called … for a field that showed no value to begin with". It also skips the `onInput(began)` and `onCancel` that would hand back NaN. `began` (`typing.current?.from ?? value`) is computed on the line above and is the value to test.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/useUnitTyping.ts
- size: line
- cause: tests `value` instead of `began`
- confidence: sure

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

<!-- done: 4 findings, files read: 10 -->
