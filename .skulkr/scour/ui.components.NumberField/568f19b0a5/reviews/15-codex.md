## A narrow fitted field can clip its stepper buttons
- where: packages/ui/src/components/NumberField/NumberField.module.css:111 (.fit .frame input)
- scenario: Put a fitted field with steppers on the end in a container narrower than the configured character width plus chrome → the frame shrinks, but the input cannot shrink and the frame clips the buttons that should remain operable.
- evidence: read
- severity: medium
- size: line
- cause: non-shrinking input in a clipped frame
- confidence: sure

## A second touch can replace the active stepper hold
- where: packages/ui/src/components/NumberField/Steppers.tsx:77 (Stepper)
- scenario: Hold increment with one finger and put a second finger on decrement → both touches report button 0, so isPrimaryPress accepts the second touch, which immediately decrements and replaces the existing hold.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/useStepRepeat.ts
- size: function
- cause: primary button test does not establish pointer ownership
- confidence: sure

## A released hold can restart after a bound is lifted
- where: packages/ui/src/components/NumberField/useStepRepeat.ts:30 (useStepRepeat)
- scenario: Press increment at 9 with a max of 10 and release while the button is disabled at 10, in a browser that suppresses pointerup on disabled buttons. If the host raises max to 20 before the repeat delay ends, the timer finds the step available again and keeps stepping after release.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/Steppers.tsx
- size: function
- cause: repeat waits to check the bound and relies on the disabled button to hear release
- confidence: likely

## An external native label names the input but leaves its steppers unnamed for the field
- where: packages/ui/src/components/NumberField/UnitField.tsx:251 (UnitFieldBody)
- scenario: Use the documented id prop with an external label such as Width and enable steppers → the input is named Width while the buttons announce only Increase and Decrease, making the buttons of adjacent externally labelled fields indistinguishable.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/Steppers.tsx
- size: function
- cause: naming reads only ARIA attributes and ignores native input labels
- confidence: sure

## The input and its steppers can announce different field names
- where: packages/ui/src/components/NumberField/UnitField.tsx:254 (UnitFieldBody)
- scenario: Give a UnitField label="Width" and aria-label="Length", with steppers enabled → aria-labelledby makes the spinbutton announce Width, but the steppers announce Increase Length and Decrease Length.
- evidence: read
- severity: low
- size: line
- cause: naming gives aria-label priority over aria-labelledby
- confidence: sure

## A decimal keypad hides the field's built-in offset syntax
- where: packages/ui/src/components/NumberField/UnitField.tsx:264 (keypadReads)
- scenario: On a phone, edit a nonnegative field with no onOffset handler → it requests a decimal keypad without an equals sign even though the documented +=5 syntax works without onOffset and commits via onChange.
- evidence: read
- severity: low
- size: design
- cause: keypad selection ties offset syntax to a callback that only changes where offsets are sent
- confidence: sure

## Relative temperature edits add the absolute unit origin
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:188 (offsetIn)
- scenario: Show kelvins with accepts={{ degC: { factor: 1, offset: 273.15 } }} and type +=2degC → the field applies or reports an increase of 275.15 K. A two-degree Celsius difference is a two-kelvin difference.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/UnitField.tsx
- size: function
- cause: an offset uses the absolute quantity reader
- confidence: sure

## An empty bounded input can step by keyboard in a direction its button disables
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:113 (useUnitTyping)
- scenario: Start with an empty or mixed field with minValue=0 and no onOffset. ArrowDown commits 0, but Decrease is disabled for that same transition and the wheel passes it through.
- evidence: read
- severity: medium
- size: function
- cause: the stepper and wheel compare against the synthetic zero while the keyboard compares against the missing value
- confidence: sure

## Blocking wheel motion at a bound leaves stale travel for the next gesture
- where: packages/ui/src/components/NumberField/UnitField.tsx:287 (useWheelSteps)
- scenario: At the minimum, scroll upward by 50 px toward an increase, downward by 100 px, then upward by 50 px again → the field increments because it adds the two upward motions across the reversal. The last motion should start a fresh accumulation.
- evidence: read
- severity: low
- size: line
- cause: the early return for blocked motion skips clearing accumulated travel
- confidence: sure

## A named field can submit its old value while displaying an uncommitted edit
- where: packages/ui/src/components/NumberField/UnitField.tsx:148 (UnitField)
- scenario: In a form with idle settling disabled, type 30 over 20 and submit through a keyboard shortcut calling requestSubmit while focus stays on the input → the hidden field sends 20. With an initially empty required field, invalid nonempty text even satisfies the visible input's native required check, allowing an empty named value to submit.
- evidence: read
- severity: medium
- size: design
- cause: the named hidden input, native validation, and commit triggers track different state
- confidence: sure

## Valid uppercase locale tags fall back to English for stepper labels
- where: packages/ui/src/components/NumberField/stepperLabels.ts:51 (stepperLabelsFor)
- scenario: Use the valid BCP 47 locale FR-FR → Intl accepts the spelling for French numeric formatting, but neither direct lookup nor the case-sensitive language fallback finds fr-FR, so the field's buttons are announced in English.
- evidence: read
- severity: low
- size: line
- cause: case-sensitive matching of case-insensitive locale tags
- confidence: sure

## Slovenian decrement labels use the wrong verb
- where: packages/ui/src/components/NumberField/stepperLabels.ts:38 (LABELS)
- scenario: In sl-SI, the decrement stepper announces Upadati followed by the field name, an intransitive verb meaning to decline or fall, where the action should say to decrease the named value, as in Zmanjšajte.
- evidence: read
- severity: low
- size: line
- cause: incorrect localized action string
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

<!-- done: 12 findings, files read: 11 -->
