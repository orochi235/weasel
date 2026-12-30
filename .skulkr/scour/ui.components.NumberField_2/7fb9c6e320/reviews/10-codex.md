## A caller's custom error disappears when the field starts read-only
- where: packages/ui/src/components/NumberField/useRequiredValue.ts:28 (useRequiredValue)
- scenario: Mount a read-only UnitField and set `setCustomValidity('Server says no')` from its input callback ref. The callback runs before the hook's layout effect. The browser reports `customError` but returns an empty `validationMessage` for the read-only input, and the hook writes that empty string back. After making the field editable, it passes validation even though the caller never cleared its error.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/UnitField.tsx
- size: design
- cause: inferring the stored custom error from a validation message suppressed for barred controls
- confidence: sure

## Submit capture handlers can see the draft before it settles
- where: packages/ui/src/components/NumberField/useSettleOnSubmit.ts:22 (useSettleOnSubmit)
- scenario: Mount a React form directly into a ShadowRoot with `createRoot(shadowRoot)`. A named UnitField holds `12.4` and its owner rounds commits to integers. The form's React `onSubmitCapture` reads `12.4` from FormData because React registered its delegated capture listener on that same root first. The hook then settles the field to `12`, which the later submit handlers see. The hook promises to settle before the form's own submit handlers.
- evidence: read
- severity: low
- fix:
- size: design
- cause: delegated React capture and settlement share an event target and phase
- confidence: likely

## Moving a mounted form out of a detached container loses submit settlement
- where: packages/ui/src/components/NumberField/useSettleOnSubmit.ts:17 (useSettleOnSubmit)
- scenario: A host renders a portal containing a form into a div staged inside a DocumentFragment, then appends the fragment to the document in its parent passive effect. The child's effect attaches the submit listener to the fragment first. Appending the fragment moves the portal div and leaves the listener on the empty fragment. Typing still reaches React's listeners on the portal div, but a later shortcut submit sends the pending draft without committing it or applying the caller's rounding.
- evidence: read
- severity: low
- fix:
- size: function
- cause: one-time event root captured before DOM adoption
- confidence: likely

## An unresolved label reference strips the field name from its steppers
- where: packages/ui/src/components/NumberField/stepperLabels.ts:61 (steppedField)
- scenario: A UnitField has `aria-label="Width"` and `aria-labelledby="width-heading"` while an optional heading is absent. The input falls back to its valid name Width. The stepper adds its own valid ID to the unresolved reference, so its accessible name becomes just Increase or Decrease. With Width and Height fields in the same view those buttons lose their distinguishing names.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/UnitField.tsx, packages/ui/src/components/NumberField/NumberField.tsx
- size: function
- cause: label reference precedence is tested by presence instead of resolution
- confidence: sure

## Form data computes a typed offset from the live preview instead of the edit baseline
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:123 (useUnitTyping)
- scenario: A named UnitField starts at 10 and mirrors `onInput` into `value`. Type 3, then replace it with `+=3`. Reading FormData returns 6 because `pending` adds 3 to the preview. Blur commits 13 because `leave` adds 3 to the edit's starting value. The hidden input is meant to represent what blur would commit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: offset serialization and commitment use different baselines
- confidence: sure

## Unfinished IME text sends live numeric previews
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:133 (useUnitTyping)
- scenario: In a UnitField with `onInput`, start an IME composition that places readable digits such as 15 in the input before confirmation. The field previews 15 immediately because `type` opens and feeds the edit before checking the composition flag. A caller previewing into its own state displays the provisional value elsewhere even if composition is canceled. The hook's composition rule reserves that text until the input method finishes.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/useTypedDraft.ts
- size: function
- cause: the composition guard covers only idle scheduling
- confidence: sure

## A required field can submit empty after validation accepts provisional IME text
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:120 (useUnitTyping)
- scenario: Start with an empty required named UnitField and no `onInput` handler. While an IME is composing readable digits, submit via a shortcut that calls `requestSubmit()` without blurring. The native input contains digits and `pending` reports a number, so validation passes. Submit settlement discards the unfinished composition and synchronously restores the empty field. The submit handler then gets an empty value because constraint validation has already run.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/UnitField.tsx
- size: function
- cause: required validation and submit settlement read different composition snapshots
- confidence: sure

## Blurring before composition ends commits unconfirmed text
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:151 (blur)
- scenario: Type 12, begin an IME composition that provisionally changes it to 123, then focus another control before `compositionend` is delivered. The blur handler clears the composition flag and commits 123. Imperative settlement at the same point would commit the pre-composition 12. The repository already exercises blur arriving without a preceding composition end.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: blur bypasses the pre-composition snapshot
- confidence: sure

## Synchronous preview updates change the baseline for a later offset
- where: packages/ui/src/components/NumberField/useTypedDraft.ts:84 (preview)
- scenario: A UnitField starts at 10. A host uses `flushSync` in `onInput` to mirror the preview into state before measuring its rendered result. Typing 15 triggers the field's reconciliation before `previewed` is set, so it treats 15 as an outside write and stores it as the offset baseline. Replacing the text with `+=2` then commits 17 instead of 12.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: marking a preview after invoking its callback
- confidence: sure

## A draft can still commit after Suspense has canceled its edit
- where: packages/ui/src/components/NumberField/useTypedDraft.ts:89 (commit)
- scenario: Start at 10, type 15 with idle settlement off, then temporarily hide the still-mounted field behind a Suspense fallback and reveal it. The layout-effect cleanup in `useControlEdits` cancels the edit and reports `onCancel`, while the typed text and its closed edit survive in state. Refocus and leave the field without changing its text. `commit` opens a new edit and emits `onChange(15)` for the text whose edit already canceled.
- evidence: read
- severity: medium
- fix: packages/ui/src/useControlEdits.ts
- size: design
- cause: retained typing outlives its edit and is treated as fresh input on settlement
- confidence: likely

## Files read

packages/ui/src/components/NumberField/index.ts
packages/ui/src/components/NumberField/stepperLabels.ts
packages/ui/src/components/NumberField/typedNumber.ts
packages/ui/src/components/NumberField/useRequiredValue.ts
packages/ui/src/components/NumberField/useSettleOnSubmit.ts
packages/ui/src/components/NumberField/useStepRepeat.ts
packages/ui/src/components/NumberField/useTypedDraft.ts
packages/ui/src/components/NumberField/useUnitTyping.ts

<!-- done: 10 findings, files read: 8 -->
