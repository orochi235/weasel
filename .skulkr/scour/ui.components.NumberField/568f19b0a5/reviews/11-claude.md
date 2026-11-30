## UnitField's arrow, Home and End handling ignores modifiers, hijacking text-editing shortcuts
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:129 (fieldKey)
- scenario: focus a UnitField with `minValue` set, type `12`, press Shift+Home to select the typed text (or Cmd+ArrowUp / Alt+ArrowUp / Shift+ArrowLeft-style caret moves on Up/Down). `spin(e.key)` sees only the key name, so Shift+Home jumps the value to `minValue` and commits it through `onChange`. Shift+ArrowUp steps by 1 and `preventDefault`s the selection. Expected: a modified key keeps its native text-editing meaning, or Shift+Arrow takes the coarse step that `COARSE_STEPS` in `@weasel-js/quantity` documents ("an arrow with Shift held"). Today it is a plain one-step spin that also blocks the selection.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/useUnitTyping.ts
- size: function
- cause: key name passed to spinKey with no modifier check
- confidence: sure

## Escape after an idle settle keeps the typed value instead of reverting
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:55 (useUnitTyping, idle settle callback)
- scenario: with the default `typing.settleWhenIdle` (true, 800 ms), focus a field showing 10, type `50`, pause for a second, then press Escape. The idle callback already called `onChange(50)` and reset `typing.current = { from: 50 }`. So `leave` → `commitTyped(NaN)` gives back 50, and the field stays at 50. UnitField's doc says it "reverts on Escape", and the `onInput` doc says Escape "sends the value it began from". Typing at ordinary speed with a pause before Escape ends in a commit the person canceled.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/useUnitTyping.ts
- size: function
- cause: idle settle rebases `typing.from`, losing the focus-time value
- confidence: likely

## A held stepper keeps repeating after the window loses focus
- where: packages/ui/src/components/NumberField/Steppers.tsx:52 (Stepper)
- scenario: press and hold a UnitField stepper, then Cmd+Tab away (or a dialog or OS popup takes focus) without moving the pointer off the button. No pointerup, pointerleave or pointercancel reaches the button, so `createStepRepeat` keeps calling `spin` every 60 ms until the value hits its bound, committing through `onChange` each time. With no bound it runs indefinitely. The kit's other held stepper (the HUD's, docs/unruled.md:2456) ends a hold on window blur too.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/Steppers.tsx, packages/ui/src/components/NumberField/useStepRepeat.ts
- size: function
- cause: no window blur / pointer capture release ends the hold
- confidence: likely

## UnitField's hidden form input still submits while the field is disabled
- where: packages/ui/src/components/NumberField/UnitField.tsx:151 (UnitField)
- scenario: `<UnitField name="width" disabled value={20} …/>` inside a `<form>`. The visible input gets native `disabled`, but the hidden `<input type="hidden" name="width">` does not. The form submits `width=20`, while a disabled native control, or React Aria's `NumberField` (whose named input is disabled), submits nothing. The two number fields answer "does a disabled field submit" differently.
- evidence: read
- severity: low
- size: line
- cause: hidden input not given the hold's disabled state
- confidence: sure

## NumberField's steppers dim twice when the field is disabled for a reason
- where: packages/ui/src/components/NumberField/NumberField.module.css:73 (.frame[data-disabled] .stepper:disabled)
- scenario: `<NumberField disabled disabledReason="…">`. `racHold` turns this into `isReadOnly` plus `data-held="disabled"` on the root, and does not set `isDisabled`. Field.module.css dims the frame to opacity 0.5 through `.field[data-held='disabled'] .frame`. The steppers are disabled (read-only) and take `.stepper:disabled` opacity 0.4. The reset that keeps them from dimming twice keys on `.frame[data-disabled]`, which React Aria's `Group` never gets here, so the steppers render at 0.2. UnitField sets `data-disabled` on its frame for every disabled state, so the same reset does apply there: the two components answer this differently.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/NumberField.module.css
- size: line
- cause: reset selector misses the held-disabled (`data-held`) state
- confidence: likely

## Stepper labels are hard-coded English, overriding React Aria's localized ones
- where: packages/ui/src/components/NumberField/NumberField.tsx:101 (NumberField); packages/ui/src/components/NumberField/Steppers.tsx:29 (Steppers)
- scenario: a NumberField under `<I18nProvider locale="de-DE">` (both fields take a locale explicitly). React Aria's `useNumberField` gives the increment and decrement buttons localized labels ("Erhöhen"/"Verringern") tied to the field's label. The explicit `aria-label="Increment"` / `"Decrement"` replaces them, so a screen reader hears English and no field name ("Increment" rather than "Increase Width").
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/NumberField.tsx, packages/ui/src/components/NumberField/Steppers.tsx
- size: line
- cause: literal aria-label overrides RAC's localized labelling
- confidence: likely

## The wheel steps once per event, so a trackpad swipe makes dozens of steps
- where: packages/ui/src/components/NumberField/UnitField.tsx:253 (useWheelSteps)
- scenario: on a Mac trackpad, with a focused UnitField, a short two-finger swipe sends tens of `wheel` events with small `deltaY` plus momentum. Each one calls `spin` and commits through `onChange`, so a flick moves the value by 20–50 steps. The doc speaks of "a wheel notch". Pinch-zoom (wheel with `ctrlKey`) also steps the value. Nothing accumulates `deltaY` or honors `deltaMode`.
- evidence: read
- severity: low
- size: function
- cause: one step per wheel event regardless of delta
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

<!-- done: 7 findings, files read: 10 -->
