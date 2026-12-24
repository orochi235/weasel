## A burst of wheel steps from typed text repeats the first result
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:82 (useUnitTyping)
- scenario: Type 12, then deliver two upward wheel notches before React renders, as can happen when native wheel events are batched. The first step commits 13 and queues clearing the draft. The second still reads the old draft of 12 and commits 13 again. The two steps should reach 14, as they do when starting from the displayed value with no draft.
- evidence: read
- severity: medium
- size: function
- cause: draft takes precedence over the carried step even after the step consumed it
- confidence: sure

## A partial wheel gesture can carry across reaching a bound
- where: packages/ui/src/components/NumberField/UnitField.tsx:286 (useWheelSteps)
- scenario: Accumulate 40 px upward in a focused field with a 48 px threshold, use ArrowUp to reach the maximum, continue scrolling upward, then use ArrowDown to leave the maximum. An 8 px upward movement now steps the value because the handler left the old 40 px intact while it passed wheel input through to the page at the bound.
- evidence: read
- severity: low
- size: line
- cause: pass-through at the bound leaves old travel in the accumulator
- confidence: sure

## A narrow fitted field can clip its steppers
- where: packages/ui/src/components/NumberField/NumberField.module.css:106 (fit layout)
- scenario: Place a fitted field with its steppers at the end in a sidebar or grid track narrower than the configured character width plus chrome. The frame shrinks to the track but the input cannot shrink and the frame clips the trailing buttons. The field should retain access to both buttons when the available width can fit the buttons and a smaller input.
- evidence: read
- severity: medium
- size: line
- cause: the input has zero flex shrink inside a clipping frame
- confidence: sure

## Releasing another pointer stops a held stepper
- where: packages/ui/src/components/NumberField/Steppers.tsx:76 (Stepper)
- scenario: Hold Increase with one finger, then touch and release Decrease with a second finger. The second touch can replace the repeat because the press check only examines its button, and either finger's release stops the shared repeat. The hold should belong to one pointer until that pointer ends it.
- evidence: read
- severity: medium
- size: function
- cause: shared repeat is started and stopped without pointer ownership
- confidence: sure

## A hold that exhausts its steps leaves its window blur listener installed
- where: packages/ui/src/components/NumberField/useStepRepeat.ts:33 (useStepRepeat)
- scenario: Press Increase one step below the maximum. The button becomes disabled and can miss release, as createStepRepeat explicitly anticipates. Its timer stops internally when it sees the bound, but the wrapper's window blur listener stays registered until a later blur, another press, or unmount. Natural exhaustion should release the hold's listener as well.
- evidence: read
- severity: low
- fix: packages/ui-input/src/stepRepeat.ts
- size: function
- cause: internal repeat exhaustion bypasses wrapper cleanup
- confidence: sure

## A native external label names the input but leaves its steppers generic
- where: packages/ui/src/components/NumberField/UnitField.tsx:253 (UnitFieldBody)
- scenario: Use the documented id prop with an external label for Width and enable steppers. The input is named Width through the native label, but the buttons are named only Increase and Decrease. In a form with several externally labeled fields, the stepper names should identify their respective fields.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/Steppers.tsx
- size: function
- cause: stepper naming only uses explicit ARIA attributes
- confidence: sure

## Steppers can name a different field from the input they control
- where: packages/ui/src/components/NumberField/UnitField.tsx:254 (UnitFieldBody)
- scenario: Give the input a visible Width label and aria-label="Size". The input has aria-labelledby pointing to Width, which takes precedence in its accessible name, while the buttons announce Increase Size and Decrease Size. They should use the input's effective label.
- evidence: read
- severity: low
- size: line
- cause: the stepper name reverses the accessible name precedence
- confidence: sure

## Valid lowercase locale tags can produce English stepper names
- where: packages/ui/src/components/NumberField/stepperLabels.ts:48 (stepperLabelsFor)
- scenario: Pass locale="FR-fr" or locale="DE-de". Intl accepts these case-insensitive tags for number formatting, but the locale table and language fallback compare with case sensitivity, so the buttons announce Increase and Decrease in English.
- evidence: read
- severity: low
- size: line
- cause: label lookup compares unnormalized language tags
- confidence: sure

## A named required field can submit an empty value with a nonempty draft
- where: packages/ui/src/components/NumberField/UnitField.tsx:148 (UnitField)
- scenario: Start with an empty required field and use a form whose keyboard shortcut calls requestSubmit without moving focus. Type 12 and submit before idle settlement. Native validation checks the visible draft and passes, but FormData gets an empty string from the hidden input. Submission should validate and serialize the same value.
- evidence: read
- severity: medium
- size: design
- cause: native validation and successful form control use different values
- confidence: sure

## An invalid surrounding Field does not activate the UnitField's error slot
- where: packages/ui/src/components/NumberField/UnitField.tsx:134 (UnitField)
- scenario: Put a UnitField with errorMessage="Wider than the page" inside an invalid Field, leaving the UnitField's own invalid prop unset. The input announces invalid and its frame draws invalid, but its message is absent and never referenced by aria-describedby. The error slot should use the same effective invalid state as the input.
- evidence: read
- severity: low
- size: function
- cause: error ids use only the local invalid prop while the input also uses inherited state
- confidence: sure

## A decimal keypad hides supported offset syntax
- where: packages/ui/src/components/NumberField/UnitField.tsx:264 (keypadReads)
- scenario: On a touch device, use a default-display field with minValue={0} and no onOffset callback. The field supports applying +=5 to its value by contract, but requests a decimal keypad that cannot enter the offset operator. Presence of onOffset changes where offsets go and has no effect on whether their syntax is supported.
- evidence: read
- severity: low
- size: line
- cause: keypad capability check equates offset support with a callback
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
packages/ui/src/components/NumberField/stepperLabels.ts
packages/ui/src/components/NumberField/useStepRepeat.ts
packages/ui/src/components/NumberField/useUnitTyping.ts
<!-- done: 11 findings, files read: 11 -->
