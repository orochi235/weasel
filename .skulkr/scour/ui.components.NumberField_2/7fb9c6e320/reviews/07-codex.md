## Unfinished IME text reaches live numeric previews
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:133 (type)
- scenario: With value 5 and onInput connected to a live inspector, begin IME composition and enter a provisional string that parses as 12. The field invokes onInput(12) immediately, so the inspector acts on text the user can still cancel. Only finalized characters should enter the numeric preview.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/useTypedDraft.ts
- size: function
- cause: composition guards the idle timer but not draft preview
- confidence: sure

## Required validation can reject the same draft that submit would commit
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:123 (pending)
- scenario: Start with a required named UnitField committed at 5 with no onClear, enter invalid nonempty text, and call form.requestSubmit() before blur. pending returns NaN and required validation prevents the submit event. Blur would discard the invalid edit and retain 5. The form should validate the same retained value if submission settles as blur does.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/UnitField.tsx
- size: design
- cause: pending models parse failure as a cleared value
- confidence: sure

## FormData applies a typed offset to the live preview instead of the offset's base
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:122 (pending)
- scenario: Wire onInput and onChange to the same state, start at 10, type 15, then replace the draft with +=2 before the idle commit. The live preview leaves value at 15 while the edit's base is 10. FormData reads 17, while blur uses the edit's base and commits 12.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/useTypedDraft.ts
- size: function
- cause: pending and leave use different offset bases
- confidence: sure

## Required submission can send an empty value when the host declines a commit
- where: packages/ui/src/components/NumberField/useSettleOnSubmit.ts:19 (onSubmit)
- scenario: Start with a required named UnitField with no value and an onChange that declines 12. Enter 12 without blurring and invoke requestSubmit(). The numeric draft passes validation. The capture listener then settles it and flushes the controlled empty value, and submission proceeds with an empty field. Submitting after blur would fail required validation.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/UnitField.tsx
- size: design
- cause: native validation precedes the synchronous settling update
- confidence: sure

## A validity message set by a callback ref is erased on a read-only field
- where: packages/ui/src/components/NumberField/useRequiredValue.ts:28 (useRequiredValue)
- scenario: Mount a read-only UnitField with a callback ref that calls setCustomValidity('Server says no') on attachment. A read-only input is barred from constraint validation, so its validationMessage is empty even though customError is set. The hook records an empty message and overwrites the caller's error. Making the field editable should expose the original caller message.
- evidence: read
- severity: low
- fix:
- size: function
- cause: validationMessage cannot recover a stored error while the element is barred from validation
- confidence: sure

## A held stepper can keep editing while Suspense hides the field
- where: packages/ui/src/components/NumberField/useStepRepeat.ts:64 (useStepRepeat)
- scenario: Press and hold an enabled stepper, then have its surrounding Suspense boundary show a fallback before the repeat delay elapses. Keep the pointer down and the window focused. Suspense disconnects layout effects while keeping passive effects, so the timer and release listeners stay live and the hidden stepper continues calling onChange. Hiding the field should end the hold.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hold cleanup uses a passive effect
- confidence: sure

## Stepper names lose the field name while aria-labelledby has no target
- where: packages/ui/src/components/NumberField/stepperLabels.ts:61 (steppedField)
- scenario: Give a UnitField both aria-label="Width" and aria-labelledby="width-label", with the referenced element conditionally absent. The input falls back to Width, but the buttons always reference themselves and the missing target, so they read only Increase and Decrease. They should name Width while the input uses that fallback.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/UnitField.tsx, packages/ui/src/components/NumberField/NumberField.tsx
- size: function
- cause: attribute presence is treated as a resolved label reference
- confidence: sure

## A synchronous preview echo changes the base of a later offset
- where: packages/ui/src/components/NumberField/useTypedDraft.ts:84 (preview)
- scenario: Start at 10 and echo onInput through flushSync, as the GradientStops selection test does for another controlled editor. Type 15, replace it with +=2 before an idle commit, then blur. The synchronous render for 15 runs before previewed is set, so reconciliation treats the echo as an outside write and changes the draft's base to 15. Blur commits 17 instead of applying the offset to the last committed 10 and producing 12.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: preview attribution is recorded after calling the host
- confidence: sure

## FormData exposes provisional IME text
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:119 (pending)
- scenario: In a named field committed at 5, begin IME composition and produce provisional text that reads as 12. Reading FormData yields 12. A submit at the same point settles the pre-composition state and sends 5. The provisional candidate should not become the field's form value.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pending bypasses the composition snapshot used by settle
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

<!-- done: 9 findings, files read: 8 -->
