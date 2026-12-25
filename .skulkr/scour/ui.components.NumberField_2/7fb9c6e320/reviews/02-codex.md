## Serbian Cyrillic locales get Latin stepper names

- where: packages/ui/src/components/NumberField/stepperLabels.ts:67 (stepperLabelsFor)
- scenario: A field with locale sr-Cyrl-RS and the label „Ширина“ gets Latin stepper verbs beside its Cyrillic label. The default Serbian locale sr-RS has the same problem.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/stepperLabels.ts
- size: line
- cause: sole Serbian table entry contains Latin strings
- confidence: sure

## Replacing an external label stops live stepper naming

- where: packages/ui/src/components/NumberField/useNativeLabel.ts:21 (useNativeLabel)
- scenario: A form replaces its keyed Width label with a keyed Height label while retaining the same UnitField and input ID. The native name becomes Height while the steppers retain Width because replacing the label in its parent produces no mutation inside the observed subtree.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/useNativeLabel.ts
- size: function
- cause: subscription captures label elements once
- confidence: sure

## Required-value cleanup clears caller-provided validation

- where: packages/ui/src/components/NumberField/useRequiredValue.ts:18 (useRequiredValue)
- scenario: A form sets a server-side validation message via UnitField's forwarded input ref. On a required empty field, entering a draft replaces that message. Committing a number then clears custom validity, allowing submission while the server-side error still applies.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/useRequiredValue.ts
- size: design
- cause: hook and caller share one custom validity slot
- confidence: sure

## A settled draft hides later controlled updates

- where: packages/ui/src/components/NumberField/useTypedDraft.ts:63 (useTypedDraft)
- scenario: Type 15 and pause while the parent accepts 15. While the field remains focused and the user has made no further edits, undo or another control sets value to 10. The input keeps showing 15 indefinitely because the draft still overrides the formatted value and the layout effect stops watching after clearing asked. Blur finally reveals 10.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/useTypedDraft.ts
- size: function
- cause: accepted draft is retained after its controlled value changes
- confidence: sure

## Typed offsets apply to a superseded controlled value

- where: packages/ui/src/components/NumberField/useUnitTyping.ts:91 (leave)
- scenario: With value 10 and no onOffset callback, type +=2, then let another control update value to 20 before blur. UnitField commits 12, overwriting the newer value. The onOffset prop documentation says the fallback offset applies to value, which is now 20.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/useUnitTyping.ts
- size: function
- cause: relative commit uses the first keystroke's baseline
- confidence: sure

## An infinite offset bypasses the supplied offset callback

- where: packages/ui/src/components/NumberField/useUnitTyping.ts:87 (leave)
- scenario: With value 5, maxValue 10 and onOffset supplied, enter +=∞ and blur. The numeric reader recognizes infinity, but the finite-delta check routes it into the absolute fallback, which clamps to 10 and calls onChange. If infinity is disallowed as a delta, the edit should be rejected. The documented absolute fallback applies when onOffset is absent.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/useUnitTyping.ts
- size: line
- cause: nonfinite offset takes the same branch as missing callback
- confidence: sure

## Native label extraction includes text hidden from assistive technology

- where: packages/ui/src/components/NumberField/useNativeLabel.ts:8 (labelText)
- scenario: An external label contains Width and an aria-hidden span for a decorative marker or duplicate visual text. The input's accessible name excludes that span, but its steppers include the span's text because the tree walker takes every text node outside the field.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/useNativeLabel.ts
- size: function
- cause: raw text traversal ignores accessible-name visibility
- confidence: sure

## Wheel and stepper actions can commit unconfirmed IME text

- where: packages/ui/src/components/NumberField/useUnitTyping.ts:61 (spin)
- scenario: While a Japanese input method is composing a numeric candidate such as １５, scroll the focused UnitField or press its increment stepper, which keeps the input focused. Spin reads the in-progress candidate, discards the draft and commits a step from 15 before the user confirms the candidate. The composition guard protects key handling and idle settling, but the other step entry points can still consume the unconfirmed text.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/useUnitTyping.ts
- size: function
- cause: step dispatch ignores active composition
- confidence: sure

## Files read

packages/ui/src/components/NumberField/index.ts
packages/ui/src/components/NumberField/stepperLabels.ts
packages/ui/src/components/NumberField/typedNumber.ts
packages/ui/src/components/NumberField/useNativeLabel.ts
packages/ui/src/components/NumberField/useRequiredValue.ts
packages/ui/src/components/NumberField/useStepRepeat.ts
packages/ui/src/components/NumberField/useTypedDraft.ts
packages/ui/src/components/NumberField/useUnitTyping.ts

<!-- done: 8 findings, files read: 8 -->
