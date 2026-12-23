## Form submission can validate a draft and serialize a different value
- where: packages/ui/src/components/NumberField/UnitField.tsx:149 (UnitField)
- scenario: In a form, render a named required UnitField with value NaN and settleWhenIdle=false. Type "12", then have the form call requestSubmit() while the field is still focused, such as from a save shortcut. The visible input passes native required validation, but the named hidden input submits an empty string because no blur or Enter committed the draft. The form should settle the draft before validating and serializing the required value.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/useUnitTyping.ts
- size: design
- cause: validation and serialization use different state
- confidence: sure

## A second touch can replace and stop the first touch's stepper hold
- where: packages/ui/src/components/NumberField/Steppers.tsx:77 (Stepper)
- scenario: Hold increment with one finger and touch decrement with another. Both touch downs use button 0, so isPrimaryPress accepts both. The second finger reverses the hold and releasing it stops repeat completely even though the first finger is still down.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/useStepRepeat.ts
- size: function
- cause: stepper hold has no pointer owner
- confidence: sure

## The repeat blur listener survives a hold that runs out of steps
- where: packages/ui/src/components/NumberField/useStepRepeat.ts:33 (useStepRepeat)
- scenario: Increment from one below max and release over the now-disabled button in a browser that suppresses pointerup there. createStepRepeat notices the bound and stops its timer, but its internal stop does not remove the blur listener installed by this hook. The finished hold keeps a window listener until another hold, a blur or unmount.
- evidence: read
- severity: low
- fix: packages/ui-input/src/stepRepeat.ts
- size: function
- cause: repeat exhaustion bypasses hook cleanup
- confidence: sure

## Steppers announce a different field name from the input
- where: packages/ui/src/components/NumberField/UnitField.tsx:253 (UnitFieldBody)
- scenario: Render steppers with label="Width" and aria-label="Size". The input receives both aria-labelledby for Width and aria-label for Size, so its accessible name is Width. The buttons drop aria-labelledby and announce Increase Size and Decrease Size. They should name the field the same way the input does.
- evidence: read
- severity: medium
- size: line
- cause: inverted accessible-name precedence
- confidence: sure

## Touch decimal keyboards can hide the documented offset syntax
- where: packages/ui/src/components/NumberField/UnitField.tsx:265 (keypadReads)
- scenario: On a phone, use a plain UnitField with minValue=0, value=12 and no onOffset. It requests a decimal keyboard that can omit the keys for +=2, even though the field explicitly supports adding that offset to value through onChange.
- evidence: read
- severity: low
- size: line
- cause: keyboard choice assumes offsets require a callback
- confidence: sure

## Relative edits after an idle commit can use a value the caller did not keep
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:69 (useUnitTyping)
- scenario: A controlled field's onChange rounds to the nearest even integer. Type 13 and pause so the caller keeps 14, then replace the draft with +=2 and blur. The retained typing baseline is 13, so the field calls onChange with 15 instead of 16. The baseline after the pause should be the value the caller kept.
- evidence: read
- severity: medium
- size: function
- cause: idle settle stores the requested number as the accepted baseline
- confidence: sure

## An arrow at a bound discards an unreadable draft while the stepper refuses it
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:100 (useUnitTyping)
- scenario: With value=maxValue=10, type "1x" and press ArrowUp. The stepper is disabled and upward wheel input does not step because the fallback starting value is already 10. ArrowUp still treats the identical result as a step, clears the draft and prevents the default key action. All three paths should agree whether a step is available.
- evidence: read
- severity: low
- size: function
- cause: spin accepts a result that spent rejects
- confidence: sure

## Lowercase locale tags lose the stepper translations
- where: packages/ui/src/components/NumberField/stepperLabels.ts:49 (stepperLabelsFor)
- scenario: Pass locale="DE-de", a valid case-insensitive locale tag. The field locale probe can return it unchanged and Intl formats German numbers, but neither the exact lookup nor the language lookup matches the capitalized language prefix, so the buttons announce English. A lowercase region also causes zh-tw to pick the Simplified Chinese language fallback.
- evidence: read
- severity: low
- size: line
- cause: locale lookup uses an uncanonicalized tag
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

<!-- done: 8 findings, files read: 11 -->
