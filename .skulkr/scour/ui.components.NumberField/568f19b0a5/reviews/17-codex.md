## German steppers put the field name after the verb when a visible label names the field
- where: packages/ui/src/components/NumberField/Steppers.tsx:30 (Steppers)
- scenario: With locale de-DE and label="Breite", the increment button's accessible name is assembled as "erhöhen Breite". The same field named with aria-label="Breite" gets "Breite erhöhen", the order specified by the German template.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/stepperLabels.ts
- size: design
- cause: external label reference is always appended after the localized verb
- confidence: sure

## Stepper names can identify a different field from the input's accessible name
- where: packages/ui/src/components/NumberField/UnitField.tsx:253 (UnitFieldBody)
- scenario: Give UnitField both aria-label="Width" and aria-labelledby pointing to visible text "Height". A valid aria-labelledby takes precedence for the input, but the increment button is named "Increase Width". It should name the same field as the input.
- evidence: read
- severity: low
- fix:
- size: line
- cause: reversed ARIA naming precedence
- confidence: sure

## A released stepper can resume repeating after a brief disable
- where: packages/ui/src/components/NumberField/useStepRepeat.ts:19 (useStepRepeat)
- scenario: Press Up, have the parent disable the field for an asynchronous update, release while its native button is disabled, then re-enable before the initial repeat delay expires. A browser can suppress the disabled button's release handler. The timer then sees an enabled field and keeps stepping after the release. The hold should end when the field first refuses input.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/Steppers.tsx
- size: function
- cause: refusal is sampled only on timer ticks
- confidence: likely

## A secondary pointer can end another pointer's stepper hold
- where: packages/ui/src/components/NumberField/Steppers.tsx:81 (Stepper)
- scenario: Hold the increase button with one touch, then place and lift a second touch on the same button. The second touch's release stops repetition even though the first is still held. The release should match the pointer that started the hold.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/useStepRepeat.ts
- size: function
- cause: release handlers lack pointer ownership
- confidence: sure

## Two wheel events before a render both step from the same typed draft
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:83 (useUnitTyping)
- scenario: With value 5 and draft "8", deliver two upward wheel notches before React commits the next render. The first sends 9 and schedules the draft to clear. The second still reads draft "8", so it fails to advance to 10 even though the wheel path has already recorded 9 in stepped.current.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: rendered draft takes precedence over the pending wheel value
- confidence: sure

## Escape from a typing edit also reaches the enclosing keyboard handler
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:167 (fieldKey)
- scenario: In a dialog with an Escape key handler on an ancestor, edit the field and press Escape. The field cancels the draft and blurs, and the same key still reaches the dialog handler and can close the dialog. The edit callback conventions say Escape ending an edit goes no further.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Escape cancellation does not consume the key event
- confidence: sure

## Settling an offset and immediately blurring can apply it twice
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:132 (useUnitTyping)
- scenario: Type "+=2" with onOffset supplied, then have a host finish the edit with settleRef.current() and move focus from the input in the same event. Settling clears the typing ref and queues a draft reset, but the synchronous blur still reads the previous render's draft and calls onOffset(2) again. The offset should apply once.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: blur reads a stale draft after explicit settlement
- confidence: sure

## Valid uppercase language tags fall back to English stepper names
- where: packages/ui/src/components/NumberField/stepperLabels.ts:51 (stepperLabelsFor)
- scenario: Pass locale="DE-de". Intl accepts the tag for German number formatting and fieldLocale can return the original spelling. Both stepper label lookups miss because the language comparison uses "DE", so the German field gets English button names.
- evidence: read
- severity: low
- fix:
- size: line
- cause: case-sensitive lookup of BCP 47 tags
- confidence: sure

## A region's numbering extension can change its stepper labels to another region's
- where: packages/ui/src/components/NumberField/stepperLabels.ts:49 (stepperLabelsFor)
- scenario: A zh-TW field with locale="zh-TW-u-nu-latn" uses zh-CN stepper strings ("提高"/"降低") because the full tag misses and zh-CN is the first language match. Choosing Latin digits should preserve the zh-TW button strings ("放大"/"縮小").
- evidence: read
- severity: low
- fix:
- size: function
- cause: regional lookup fails to strip locale extensions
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

<!-- done: 9 findings, files read: 11 -->
