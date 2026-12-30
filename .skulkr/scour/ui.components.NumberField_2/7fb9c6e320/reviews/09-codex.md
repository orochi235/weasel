## Form data uses the live preview as the base for a typed offset
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:122 (pending)
- scenario: A named field starts at 10 and the host echoes onInput into value. Type 20 and replace it with +=5 before the idle commit. FormData reads 25 while the draft is held, but blur commits 15. Both paths should compute the offset from the same base, 10.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/useTypedDraft.ts
- size: function
- cause: pending uses the echoed value prop while settlement uses the typing baseline
- confidence: sure

## A required field can pass submit validation using unfinished IME text
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:119 (pending)
- scenario: A required named field starts empty, and an IME displays a parseable number before composition ends. The host submits via requestSubmit while the input still has focus. The displayed text passes native required validation and pending supplies a number, but the submit listener discards the unfinished composition and the form sends an empty value. Validation should check the same value the submit will send.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/UnitField.tsx
- size: function
- cause: required validity is computed from the live composition but submit settles the pre-composition draft
- confidence: sure

## Typing the original number loses the commit after an outside write
- where: packages/ui/src/components/NumberField/useTypedDraft.ts:88 (commit)
- scenario: A field without onInput starts at 10. Type 10.0 and have another control write 20 before blur. The draft still shows 10.0 and its typing baseline is updated to 20, but blur leaves 20 because the open edit compares 10 to the original 10. The visible draft should commit 10 just as any other readable draft would.
- evidence: read
- severity: medium
- fix: packages/ui-input/src/controlEdits.ts
- size: function
- cause: the typing baseline is reconciled but commit delegates equality to the edit's original baseline
- confidence: sure

## Mounting read-only erases custom validity set by the forwarded ref
- where: packages/ui/src/components/NumberField/useRequiredValue.ts:28 (useRequiredValue)
- scenario: Mount UnitField readOnly with a ref callback that calls setCustomValidity('Server says no') on attachment. customError is set, but validationMessage is empty while the input is barred from constraint validation. The layout effect captures the empty string and overwrites the native message. When readOnly is removed, the input should still report the caller's error.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/UnitField.tsx
- size: function
- cause: reads native validationMessage while the input is barred from validation
- confidence: sure

## A held stepper can continue editing behind a Suspense fallback
- where: packages/ui/src/components/NumberField/useStepRepeat.ts:64 (useStepRepeat)
- scenario: Begin holding a UnitField stepper and let a sibling suspend an already revealed Suspense boundary before releasing the pointer. Suspense hides the field and disconnects layout effects while its passive effect and repeat timer remain active. A tick can still call onChange while the button is hidden. Hiding the button should end the hold.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hold cleanup is tied to a passive effect
- confidence: likely

## Steppers lose the field name when aria-labelledby stops resolving
- where: packages/ui/src/components/NumberField/stepperLabels.ts:60 (steppedField)
- scenario: A UnitField supplies aria-label="Width" as a fallback and aria-labelledby="selected-width" for a heading that is conditionally rendered. When the heading disappears, the input reverts to Width, but the steppers still reference the absent heading and name themselves only Increase and Decrease. The buttons should follow the input's fallback name.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/UnitField.tsx, packages/ui/src/components/NumberField/NumberField.tsx
- size: function
- cause: any nonempty ID reference string suppresses the fallback even if no reference resolves
- confidence: sure

## Submit settlement stops following a field when its form moves to another root
- where: packages/ui/src/components/NumberField/useSettleOnSubmit.ts:17 (useSettleOnSubmit)
- scenario: Mount a React form in a standalone container and move that mounted container into a shadow root after the field's effect runs. Type 12.4 in a named UnitField whose onChange rounds to 12, then call requestSubmit while it is focused. The listener remains on the original root, so settlement can be missed when the original root was the document and the form moved into the shadow root. A submit should commit and send 12.
- evidence: read
- severity: low
- fix:
- size: design
- cause: the root is captured once while the form is read per submit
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
<!-- done: 7 findings, files read: 8 -->
