## A disabled NumberField still submits when it has a disabled reason
- where: packages/ui/src/components/NumberField/NumberField.tsx:120 (NumberField)
- scenario: Submit a form with a named NumberField whose value is 120 and which has disabled=true and a disabledReason. The reason keeps the control reachable, so useRacHold supplies isReadOnly and omits isDisabled. FormValue sees an enabled hidden input and submits 120. Removing the reason excludes the field, although the field is disabled in both cases.
- evidence: read
- severity: medium
- size: line
- cause: form participation uses React Aria focusability state
- confidence: sure

## A NumberField mounted mixed forgets its default when the form resets
- where: packages/ui/src/components/NumberField/NumberField.tsx:89 (NumberField)
- scenario: Mount an uncontrolled field inside a form with defaultValue={5} and mixed=true. Commit 7 and have the parent clear mixed, then reset the form. The wrapper provided React Aria with NaN on mount and did not pass defaultValue. React Aria captured NaN as its reset baseline, so reset clears the input instead of restoring 5.
- evidence: read
- severity: medium
- size: design
- cause: reset baseline comes from the initial mixed presentation
- confidence: sure

## A NumberField associated with an external form submits without its required check
- where: packages/ui/src/components/NumberField/NumberField.tsx:111 (NumberField)
- scenario: Render a required NumberField with name="width" and form="settings" beside the form with that id. FormValue participates in settings, but the visible input has no form owner because React Aria strips form from the visible input props and the wrapper only passes it to the hidden input. The settings form can submit an empty width, and its reset does not reach the numeric state.
- evidence: read
- severity: medium
- size: line
- cause: form ownership reaches only the serialization input
- confidence: sure

## NumberField stepper names omit an external native label
- where: packages/ui/src/components/NumberField/NumberField.tsx:138 (Stepper)
- scenario: Use a native label with htmlFor="width" and a NumberField with id="width" and no other label props. The input is named by the native label, but neither field aria props nor the React Aria button slots provide that label's text or id. The buttons announce just “Increase” and “Decrease”, leaving adjacent numeric fields' buttons indistinguishable. UnitField supports this same label arrangement.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/NumberField.tsx, packages/ui/src/components/NumberField/useNativeLabel.ts
- size: function
- cause: stepper naming omits native label associations
- confidence: sure

## UnitField lets an enclosing Field claim its internally labeled input
- where: packages/ui/src/components/NumberField/UnitField.tsx:149 (UnitField)
- scenario: Render <Field label="Dimensions"><UnitField label="Width" value={20} onChange={setWidth} /></Field>. UnitField registers its own label through aria-labelledby but omits labeled=true, so useFieldControl tells the enclosing Field to point its label at the same input. Clicking Dimensions focuses Width even though a control drawing its own label is documented to withdraw the outer label's target. NumberField passes the labeled flag in this arrangement.
- evidence: read
- severity: low
- size: line
- cause: own label omitted from the field target contract
- confidence: sure

## UnitField requests a keypad that cannot type its built-in relative syntax
- where: packages/ui/src/components/NumberField/UnitField.tsx:280 (keypadReads)
- scenario: On a phone, edit a plain UnitField with minValue={0} and value={12}. The default relative syntax supports +=5 to commit 17 through onChange even without onOffset, but the requested decimal keypad can omit both + and =. Supplying onOffset switches to a text keyboard while leaving the same syntax available.
- evidence: read
- severity: low
- size: design
- cause: keypad selection equates offset syntax with an offset callback
- confidence: sure

## Touch can keep repeating a UnitField stepper after sliding off it
- where: packages/ui/src/components/NumberField/Steppers.tsx:67 (Stepper)
- scenario: In a touch browser, press the up stepper, slide sideways off it without triggering a browser pan, and keep holding. Implicit pointer capture keeps the events targeted at the button and suppresses pointerleave, so the repeat continues until release. The same slide off with a mouse stops the repeat at the button boundary.
- evidence: read
- severity: low
- size: function
- cause: hold exit depends on pointerleave during implicit capture
- confidence: sure

## An active UnitField draft overrides a newly mixed selection
- where: packages/ui/src/components/NumberField/UnitField.tsx:250 (UnitFieldBody)
- scenario: With idle settling off, type 12 into a UnitField, then change its props to mixed=true while it is still focused, as when a selection changes through a keyboard shortcut. The component still renders the old draft instead of the empty Mixed state. A later blur can commit 12 using the current callbacks even though the draft predates the mixed selection.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/UnitField.tsx, packages/ui/src/components/NumberField/useUnitTyping.ts, packages/ui/src/components/NumberField/useTypedDraft.ts
- size: design
- cause: mixed transition leaves the previous draft active
- confidence: sure

## A required mixed NumberField blocks a native submit
- where: packages/ui/src/components/NumberField/NumberField.tsx:93 (NumberField)
- scenario: Render a required field for a selection whose members all have widths but differ, so mixed=true. The wrapper displays the empty Mixed placeholder and still forwards required to React Aria. The native form treats the deliberately blank display as a missing width and refuses to submit until the user overwrites the selection. UnitField exempts the same mixed state from the required check.
- evidence: read
- severity: medium
- size: line
- cause: required validation treats the mixed presentation as missing input
- confidence: sure

## UnitField's visible label overrides an explicit aria-label
- where: packages/ui/src/components/NumberField/UnitField.tsx:152 (UnitField)
- scenario: Give a UnitField label="Width" and aria-label="Page width in centimeters" with no aria-labelledby. The component sets aria-labelledby to its generated visual label id anyway, so the input and its stepper buttons read “Width” and lose the caller's accessible context. NumberField leaves aria-label in charge when supplied alongside a visible label.
- evidence: read
- severity: low
- size: line
- cause: generated label reference takes precedence over the caller's name
- confidence: sure

## Files read
packages/ui/src/components/NumberField/NumberField.module.css
packages/ui/src/components/NumberField/NumberField.stories.module.css
packages/ui/src/components/NumberField/NumberField.stories.tsx
packages/ui/src/components/NumberField/NumberField.tsx
packages/ui/src/components/NumberField/Steppers.tsx
packages/ui/src/components/NumberField/UnitField.stories.tsx
packages/ui/src/components/NumberField/UnitField.tsx
<!-- done: 10 findings, files read: 7 -->
