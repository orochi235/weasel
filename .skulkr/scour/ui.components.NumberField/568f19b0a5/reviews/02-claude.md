## onClear fires for a field that began empty once an onInput preview has filled `value`
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:97 (leave)
- scenario: UnitField at `value=NaN` with `onInput` wired to the caller's state (as the `onInput` doc invites) and `onClear` set. Type `5`: `onInput(5)`, and the caller re-renders with `value=5`. Delete back to empty and blur. `leave` tests `!Number.isNaN(value)`, which is now the preview 5, so `onClear()` runs. The `onClear` doc says it is "Not called ... for a field that showed no value to begin with". The test should be against `began` (`typing.current?.from`), the value typing started from. Today the caller gets "unset" for a value it never had, and gets no `onInput(NaN)`/`onCancel` that would drop the preview.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/useUnitTyping.ts
- size: line
- cause: tests live `value` instead of where typing began
- confidence: sure

## A held-disabled NumberField dims its steppers twice
- where: packages/ui/src/components/NumberField/NumberField.module.css:75 (`.frame[data-disabled] .stepper:disabled`)
- scenario: `<NumberField disabled disabledReason="…">`. `racHold` turns this into React Aria `isReadOnly` plus `data-held="disabled"` on the root, not `isDisabled`. The frame dims to 0.5 through Field.module.css's `.field:is([data-disabled], [data-held='disabled']) .frame`. React Aria disables the read-only field's increment and decrement buttons, so `.stepper:disabled` gives them opacity 0.4 as well. The opacity-1 reset only matches `.frame[data-disabled]`, and React Aria's Group carries `data-disabled` only under `isDisabled`. So the steppers show at 0.2, against the rule's own comment ("A disabled field dims at its frame, steppers included"). A plain `disabled` NumberField, and UnitField (whose frame takes `data-disabled` for any disabled state), are unaffected.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/NumberField.module.css
- size: line
- cause: the reset selector misses the `data-held='disabled'` path
- confidence: likely

## The wheel steps once per wheel event, so a trackpad swipe takes dozens of steps
- where: packages/ui/src/components/NumberField/UnitField.tsx:252 (useWheelSteps)
- scenario: with the UnitField focused, a short two-finger swipe on a macOS trackpad fires many `wheel` events, each with a small `deltaY`. Each one with `deltaY !== 0` calls `spin`, so a slight swipe moves the value by 30 or more steps and commits each through `onChange`. The prop doc describes "a wheel notch" adding one step, and that holds only for a notched mouse in line mode. Nothing adds up `deltaY` or honors `deltaMode`.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/UnitField.tsx
- size: function
- cause: no delta accumulation per step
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
