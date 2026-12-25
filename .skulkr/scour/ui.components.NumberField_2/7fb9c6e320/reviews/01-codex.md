## Adding or retargeting an external label can leave stepper names stale

- where: packages/ui/src/components/NumberField/useNativeLabel.ts:21 (useNativeLabel)
- scenario: Mount a UnitField with steppers and id="width", then insert an external label with htmlFor="width" through an independently updating sibling. The input gains its native name, but the steppers retain their action-only names because the subscription captured an empty label list. Retargeting a label through its for attribute also produces no observed mutation.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: Subscription watches only the initial labels and only their text and children.
- confidence: sure

## Native naming puts hidden label text into stepper names

- where: packages/ui/src/components/NumberField/useNativeLabel.ts:9 (labelText)
- scenario: An external label contains Width followed by a hidden span with internal help text. The input's native accessible name is Width, but the increase button's name includes the hidden text because the text walker excludes only the field frame.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: Raw text traversal ignores accessibility visibility.
- confidence: sure

## Serbian Cyrillic locales receive Latin-script stepper labels

- where: packages/ui/src/components/NumberField/stepperLabels.ts:41 (stepperLabelsFor)
- scenario: A field with locale sr-Cyrl-RS and a Cyrillic field name gets Increase and Decrease verbs written in Serbian Latin. The only Serbian entry supplies Latin text, so the lookup cannot return a label in the requested script.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: Serbian label content and locale tag do not distinguish scripts.
- confidence: sure

## An arrow step ignores an infinity draft that the field clamps to a finite value

- where: packages/ui/src/components/NumberField/typedNumber.ts:24 (stepFor)
- scenario: A UnitField holds 5 with bounds 0–10 and no endless end. Paste ∞ and press ArrowDown. Preview and blur interpret the draft as 10 through settled, but stepping rejects the raw infinity, starts from 5, and commits 4. Stepping down from the number that draft represents should land at 9.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: Step origin checks representability before accounting for a clamped infinity.
- confidence: sure

## A nonfinite offset can commit an absolute value even when onOffset is provided

- where: packages/ui/src/components/NumberField/useUnitTyping.ts:87 (leave)
- scenario: In a UnitField at 5 with maxValue={10} and onOffset supplied, paste +=∞ and blur. The offset reader accepts ∞ but the finite-delta check rejects it, so the code adds it to 5, clamps the result to 10, and calls onChange. An unusable offset should cancel rather than replace the field with its maximum when the consumer requested offset semantics.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: Offsets rejected by the delta callback fall through to local absolute commits.
- confidence: sure

## Wheel and pointer steps can commit provisional input-method text

- where: packages/ui/src/components/NumberField/useUnitTyping.ts:60 (spin)
- scenario: With the field focused, an input method produces a provisional numeric draft of 12 during composition. A wheel notch or a click on the increment stepper before composition ends reads that draft and commits 13. The draft can still change or be canceled by the input method and should not be used as a committed step origin during composition.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: Composition guards keyboard and idle paths but is ignored by wheel and stepper actions.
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

<!-- done: 6 findings, files read: 8 -->
