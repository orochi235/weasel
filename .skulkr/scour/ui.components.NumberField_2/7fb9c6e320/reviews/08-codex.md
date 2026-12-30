## Required validation accepts a provisional IME number that submit then discards
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:119 (pending)
- scenario: Start with an empty required named UnitField, compose a readable number without ending composition, then call requestSubmit from a shortcut. The provisional draft supplies a numeric pending value, so validation passes. The submit listener settles the pre-composition text, which was absent, and the form sends an empty value. Required validation should use the same composition snapshot as submit settling.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/UnitField.tsx
- size: function
- cause: form projection ignores composition state
- confidence: sure

## FormData applies an offset to a live preview instead of the edit's base
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:122 (pending)
- scenario: Bind both onInput and onChange to the same state setter, starting at 20 with idle settling off. Type 30, then replace the draft with +=5 before leaving. FormData reads 35 from the echoed preview plus the offset, but leaving commits 25 from the edit's starting value. The hidden input should project the same offset base that leaving uses.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: offset projection reads value while commit reads at
- confidence: sure

## A missing aria-labelledby target drops the field name from its stepper buttons
- where: packages/ui/src/components/NumberField/stepperLabels.ts:61 (steppedField)
- scenario: Give a UnitField both aria-label="Width" and aria-labelledby pointing at a conditionally rendered heading. When that heading is absent, the input falls back to Width, but the buttons reference their own IDs plus the missing heading. Their self-reference is valid and contributes only Increase or Decrease, leaving identically named buttons in a group of fields.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/Steppers.tsx, packages/ui/src/components/NumberField/NumberField.tsx
- size: function
- cause: button names assume every supplied label reference resolves
- confidence: sure

## A form mounted detached loses submit settling when attached
- where: packages/ui/src/components/NumberField/useSettleOnSubmit.ts:18 (useSettleOnSubmit)
- scenario: Mount a named field and its form into a detached section, let effects run, and then append the form from that section into the page. Typing and submitting via requestSubmit bypasses the listener still attached to the section. For a UnitField whose onChange rounds 12.4 to 12, the submit handler gets 12.4 and no commit. The listener should follow the DOM location where the form submits.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: submit root captured once
- confidence: sure

## An offset that returns to the old edit's start loses its commit after an external update
- where: packages/ui/src/components/NumberField/useTypedDraft.ts:88 (commit)
- scenario: Start at 10, type 15 with live preview, then have another control set the value to 20 in a separate render. Replace the draft with -=10 and blur. Reconciliation has updated the offset base to 20, so the result is 10, but commit passes it to the original edit, which still starts at 10. That edit calls onCancel instead of onChange(10), so a caller that saves only on commit loses the offset.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: offset base rebases but commit equality still uses the original edit base
- confidence: sure

## A held stepper keeps changing the value while Suspense hides the field
- where: packages/ui/src/components/NumberField/useStepRepeat.ts:64 (useStepRepeat)
- scenario: Hold Increase while a previously revealed Suspense subtree containing a UnitField falls back. Leave the pointer stationary and held. Suspense disconnects the subtree's layout effects and hides its DOM, but the passive cleanup that stops the repeat stays mounted. Timer ticks can keep firing onChange while the field is hidden.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: hold teardown is tied to passive effect cleanup
- confidence: sure

## A custom validity message set before layout is lost on a disabled input
- where: packages/ui/src/components/NumberField/useRequiredValue.ts:28 (useRequiredValue)
- scenario: Use a forwarded input ref callback to set a server validation message on a UnitField that mounts disabled, then enable it after loading. The ref runs before the layout effect. The disabled input has customError set, but validationMessage is empty while it is barred from constraint validation. The hook reads that empty string and clears the caller's native error, so enabling the field leaves it valid.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/UnitField.tsx
- size: design
- cause: existing custom error recovered from a getter that hides barred inputs' messages
- confidence: sure

## A declined commit can submit an empty required field
- where: packages/ui/src/components/NumberField/useSettleOnSubmit.ts:20 (onSubmit)
- scenario: Start a named required UnitField empty and type a readable number that the caller rejects in onChange, such as a width already taken by another item. requestSubmit passes native validation against the readable draft. Settling clears the draft, leaving the required input and its hidden form value empty, but submission continues without checking the settled value.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/UnitField.tsx
- size: function
- cause: draft is settled after the browser's only validation pass
- confidence: sure

## The offset operator rejects the same minus sign the field displays
- where: packages/ui/src/components/NumberField/typedNumber.ts:41 (offsetIn)
- scenario: Paste −=2 into a UnitField showing 10, using the same Unicode minus the quantity display emits for negative values. Ordinary quantities accept either minus spelling, but the offset recognizer only accepts ASCII hyphen, so blur restores 10 instead of committing 8.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: offset grammar omits the quantity parser's Unicode minus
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
