## Stepper names lose the field name when its labelled-by target is absent
- where: packages/ui/src/components/NumberField/stepperLabels.ts:60 (steppedField)
- scenario: Render a UnitField with steppers, aria-label="Width", and aria-labelledby pointing to a conditional heading before that heading exists. The input falls back to "Width", but the helper discards that fallback and the buttons have only "Increase" and "Decrease". The buttons should include the input's fallback name.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/UnitField.tsx
- size: function
- cause: labelled-by presence treated as successful name resolution
- confidence: sure

## A caller's existing custom error is erased on a read-only field
- where: packages/ui/src/components/NumberField/useRequiredValue.ts:28 (useRequiredValue)
- scenario: A UnitField mounts read-only and its callback ref sets a custom validity message. The element reports customError but is barred from validation, so validationMessage is empty. The hook writes that empty string back over the caller's message and the error stays lost when the field becomes editable.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/UnitField.tsx
- size: design
- cause: validationMessage hides stored errors on barred controls
- confidence: sure

## Submit settling stops working when a detached form is inserted into the document
- where: packages/ui/src/components/NumberField/useSettleOnSubmit.ts:17 (useSettleOnSubmit)
- scenario: Mount a named NumberField in a detached React container, let effects run, then append the container to the document. With defaultValue={20}, type 30 and call requestSubmit while the input is focused. The submit now travels through the document, while the listener remains on the former root. The field stays in its draft and the hidden input sends 20 instead of committing and sending 30.
- evidence: read
- severity: low
- fix:
- size: function
- cause: event root captured only at mount
- confidence: sure

## Form data applies a typed offset to the live preview instead of its starting value
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:122 (pending)
- scenario: A named UnitField starts at 10 with onInput and onChange both updating its controlled value. Type 15, then replace the draft with +=2 before the idle timer fires. FormData reads 17 from the hidden input, but blurring the same draft commits 12. The hidden input should use the same base as blur.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/useTypedDraft.ts
- size: function
- cause: pending offsets use the current prop while blur uses the edit base
- confidence: sure

## An offset back to the original value can be dropped after an outside write
- where: packages/ui/src/components/NumberField/useTypedDraft.ts:88 (commit)
- scenario: Start at 10, type 13 to open an edit, then let another control write 20. Replace the draft with -=10 and blur. The reconciled offset starts at 20 and targets 10, but the still-open edit compares against its original 10 and cancels. A host without onInput keeps 20 and never gets the expected onChange(10).
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/useUnitTyping.ts
- size: function
- cause: update to the offset base does not update the commit's equality baseline
- confidence: sure

## Provisional IME text is sent to the live-value callback
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:133 (useUnitTyping)
- scenario: Start at 5 and compose a readable numeral such as 12 in a UnitField with onInput. The composing change calls type, which opens an edit and sends onInput(12) immediately. The host can display or apply that provisional value even if the user cancels the composition. Preview should wait for finalized text, as the hook's composition contract describes.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/useTypedDraft.ts
- size: function
- cause: composition guard only suppresses the idle timer
- confidence: sure

## A hold that starts during composition can step after composition ends
- where: packages/ui/src/components/NumberField/useStepRepeat.ts:55 (useStepRepeat)
- scenario: Start an IME composition in UnitField and press and hold its enabled increment button while still composing. The immediate spin refuses. End composition with the keyboard before the repeat delay elapses. When the timer fires, spent now permits a step so the button changes the value from a press that had no available step when it began.
- evidence: read
- severity: low
- fix:
- size: line
- cause: repeat starts without checking whether the first step is available
- confidence: sure

## Required validation can pass on provisional IME text and submit an empty value
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:119 (pending)
- scenario: Focus an empty required named UnitField and let an IME produce provisional text "12". A shortcut calls requestSubmit before composition ends. The rendered draft makes native required validation pass and pending reads 12, so there is no custom error. The submit listener then settles from before composition, which had no value, and the form sends an empty value. The required check should use the text the submit path can actually settle.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/UnitField.tsx
- size: function
- cause: required validation and submit settling read different composition states
- confidence: sure

## Files read

packages/ui/src/components/NumberField/index.ts
packages/ui/src/components/NumberField/stepperLabels.ts
packages/ui/src/components/NumberField/typedNumber.ts
packages/ui/src/components/NumberField/useRequiredValue.ts
packages/ui/src/components/NumberField/useSettleOnSubmit.ts
packages/ui/src/components/NumberField/useStepRepeat.ts
packages/ui/src/components/NumberField/useTypedDraft.ts
packages/ui/src/components/NumberField/useUnitTyping.ts

<!-- done: 8 findings, files read: 8 -->
