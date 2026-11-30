# Findings: ui.components.NumberField

## UnitField steps on modified Home/End/arrow keys, so Shift+Home / Shift+End jump the value to a bound instead of selecting text
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:132 (fieldKey)
- scenario: a `UnitField` with `minValue={0}` showing `25`, focused. The user presses Shift+Home to select the text, or Cmd/Ctrl+ArrowUp to move the caret. `fieldKey` passes `e.key` to `spin` with no modifier check, so `spinKey('Home', …)` returns the min, `onChange(0)` commits, and the default (selection) is prevented. React Aria's `NumberField`, which `NumberField` wraps, leaves a key with Ctrl/Meta/Shift/Alt held to the browser, so the two number fields in this folder answer the same key two ways. Expected: a modified key keeps its text-editing meaning.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/useUnitTyping.ts
- size: line
- cause: no modifier guard before spin
- confidence: likely

## A held UnitField stepper keeps repeating after the window loses focus mid-hold
- where: packages/ui/src/components/NumberField/Steppers.tsx:54 (Stepper)
- scenario: the user holds the mouse down on ▲ in a field with no `maxValue`, then Cmd+Tabs away (or a system dialog takes focus) before releasing. The release goes to another window, so `pointerup` never reaches the button, and `pointerleave` fires only if the pointer later moves over the page. `createStepRepeat` stops only on `stop()` or when `spent` says the key is at a bound, so the value keeps climbing every 60 ms, committing `onChange` each time, until the pointer comes back. Expected: the hold ends on window blur (or the button takes pointer capture and listens for `lostpointercapture`).
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/Steppers.tsx, packages/ui/src/components/NumberField/useStepRepeat.ts
- size: function
- cause: release only via element pointer events
- confidence: likely

## Stepper labels are hard-coded English, overriding React Aria's localized ones
- where: packages/ui/src/components/NumberField/NumberField.tsx:104 (NumberField); packages/ui/src/components/NumberField/Steppers.tsx:28 (Steppers)
- scenario: a `NumberField` under `<I18nProvider locale="de-DE">` (or a `UnitField` with `locale="fr-FR"`, which already formats its number in French). React Aria gives the increment/decrement slots localized labels that name the field ("Erhöhen Breite"). The explicit `aria-label="Increment"` replaces them, so a screen reader announces English "Increment"/"Decrement" with no field name in every locale. `UnitField`'s own steppers have the same fixed English labels.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/NumberField.tsx, packages/ui/src/components/NumberField/Steppers.tsx
- size: function
- cause: literal English aria-labels
- confidence: likely

## After an idle settle, Escape no longer reverts what was typed, though the docs say Escape reverts
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:56 (useUnitTyping, idle settle)
- scenario: `UnitField` at `12`, with the default `settleWhenIdle` (the kit's `SETTLE_WHEN_IDLE` is `true`). The user types `50`, pauses for 800 ms, then presses Escape. The idle settle has already called `onChange(50)` and reset `typing.current` to `{ from: 50, sent: false }`, so `leave` → `commitTyped(NaN)` does nothing and the field stays at 50. `UnitField`'s doc ("reverts on Escape") and `onInput`'s ("Typing that ends in Escape … sends the value it began from") both promise the 12. Either the docs say Escape reverts only what has not settled yet, or the settle keeps the pre-typing value to restore.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/useUnitTyping.ts, packages/ui/src/components/NumberField/UnitField.tsx
- size: function
- cause: idle settle overwrites typing origin
- confidence: likely

## onClear fires for a field that began empty, when a live-value caller took a keystroke's value
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:94 (leave)
- scenario: a `UnitField` with `onInput` and `onClear` whose caller holds the live value, starting at NaN. The user types `5` (`onInput(5)`, so the caller sets `value` to 5), deletes it, and blurs. `leave` tests `!Number.isNaN(value)` against the current (live) `value` rather than `began` (the `typing.current.from`, NaN), so `onClear()` is called and `onCancel` is not. The `onClear` doc says it is "not called … for a field that showed no value to begin with". The test should be on `began`.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/useUnitTyping.ts
- size: line
- cause: checks live value, not typing origin
- confidence: likely

## NumberField's steppers dim twice when the field is held disabled for a reason
- where: packages/ui/src/components/NumberField/NumberField.module.css:76 (.frame[data-disabled] .stepper:disabled)
- scenario: `<NumberField disabled disabledReason="…">`. `racHold` turns a reachable disabled hold into React Aria read-only with `data-held="disabled"`, so the frame dims through `.field[data-held='disabled'] .frame` (opacity 0.5 + filter), but the `Group` never gets `data-disabled`. The override that resets the steppers' own opacity matches only `.frame[data-disabled]`, so the steppers (disabled by React Aria's read-only) get 0.4 inside 0.5, about 0.2, and the disabled filter twice. Even where the override does match, it resets `opacity` but not `filter`, so `--wzl-disabled-filter` still applies twice.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/NumberField.module.css
- size: line
- cause: override keyed on data-disabled only
- confidence: likely

## Files read
packages/ui/src/components/NumberField/NumberField.module.css
packages/ui/src/components/NumberField/NumberField.stories.module.css
packages/ui/src/components/NumberField/NumberField.stories.tsx
packages/ui/src/components/NumberField/NumberField.tsx
packages/ui/src/components/NumberField/Steppers.tsx
packages/ui/src/components/NumberField/UnitField.stories.tsx
packages/ui/src/components/NumberField/UnitField.tsx
packages/ui/src/components/NumberField/index.ts
packages/ui/src/components/NumberField/useStepRepeat.ts
packages/ui/src/components/NumberField/useUnitTyping.ts

<!-- done: 6 findings, files read: 10 -->
