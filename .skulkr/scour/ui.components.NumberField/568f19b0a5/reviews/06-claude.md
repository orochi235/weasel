## UnitField's wheel takes a full step per wheel event, whatever its delta, so a trackpad swipe runs the value dozens of steps
- where: packages/ui/src/components/NumberField/UnitField.tsx:247 (useWheelSteps)
- scenario: a focused UnitField on macOS with a trackpad; a short two-finger swipe sends a few dozen `wheel` events with `deltaY` of 1–10 px each. Every event with `deltaY !== 0` calls `spin('ArrowUp'|'ArrowDown')`, so one small swipe moves the value by tens of steps (plus momentum events after the fingers lift). It should accumulate `deltaY`, scaled by `deltaMode` (the kit's `WHEEL_LINE_PX` convention), and step once per notch-sized amount, as a mouse notch does.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/UnitField.tsx
- size: function
- cause: delta magnitude and deltaMode ignored
- confidence: likely

## Wheel events arriving before the field re-renders all step from the same stale value, so steps are lost
- where: packages/ui/src/components/NumberField/UnitField.tsx:177 (UnitFieldBody, latestSpin/latestSpent effect); useUnitTyping.ts:59 (from)
- scenario: a free-spinning mouse wheel or a fast trackpad sends several wheel events within one frame. `spin` computes `from()` from the `value` prop captured in the render whose closure `latestSpin` holds; the native listener's `onChange(next)` schedules the parent's re-render (continuous priority, not sync), and `latestSpin.current` is only replaced in a passive effect after that render commits. Every event until then computes the same `next` from the same old value and calls `onChange(next)` again, so three notches move one step. The step should start from the last value this field sent (e.g. held in a ref updated by `spin`), not only the prop.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/useUnitTyping.ts, packages/ui/src/components/NumberField/UnitField.tsx
- size: function
- cause: step base read from stale prop closure
- confidence: likely

## Stepping a mixed UnitField collapses every value to one absolute number instead of offsetting them
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:59 (from / stepStart) and :60 (spin)
- scenario: a field with `mixed` and `onOffset`, standing for widths 10 and 30. ArrowUp, the wheel or a stepper: `value` is NaN, so `stepStart` returns 0, `spinKey` gives 1, and `spin` calls `onChange(1)` — both widths become 1. The field already routes relative input (`+=1`) to `onOffset` for exactly this case; an arrow/stepper/wheel step is a relative move by `±step` and should go to `onOffset(±step)` when the field is mixed and `onOffset` is given (Home/End stay absolute).
- evidence: read
- severity: medium
- size: function
- cause: mixed step starts from 0 and commits absolute
- confidence: likely

## A ctrl+wheel trackpad pinch over a focused UnitField steps the value and blocks page zoom
- where: packages/ui/src/components/NumberField/UnitField.tsx:247 (useWheelSteps)
- scenario: with the field focused, a pinch on a macOS trackpad arrives as `wheel` events with `ctrlKey: true` (the kit treats these as pinch elsewhere, unruled.md 2026-11-13 minimap). The listener ignores `ctrlKey`, steps the value on each event and calls `preventDefault`, so the user's zoom gesture edits the number instead. It should leave ctrl-wheel alone.
- evidence: read
- severity: low
- size: line
- cause: no ctrlKey check
- confidence: likely

## UnitField's hidden form input submits the value while the field is disabled
- where: packages/ui/src/components/NumberField/UnitField.tsx:154 (UnitField)
- scenario: `<UnitField name="width" disabled value={20} …/>` inside a `<form>`; submitting sends `width=20`. A disabled native control is left out of the form data; the hidden `<input type="hidden" name>` carries no `disabled`, so the disabled field's value submits anyway. It should take `disabled` when the hold's state is disabled (not readOnly, which does submit).
- evidence: read
- severity: low
- size: line
- cause: hidden input ignores hold state
- confidence: likely

## Stepper buttons' accessible names are hard-coded English
- where: packages/ui/src/components/NumberField/NumberField.tsx:104 (NumberField); packages/ui/src/components/NumberField/Steppers.tsx:29 (Steppers)
- scenario: in a `de-DE` `<I18nProvider>`, React Aria's NumberField gives its increment/decrement buttons localized names, but `aria-label="Increment"`/`"Decrement"` on the `RACButton`s overrides them, and UnitField's steppers use the same English strings, so a screen reader announces English in a localized UI while the field itself reads its number in the locale (`useFieldLocale`).
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/NumberField.tsx, packages/ui/src/components/NumberField/Steppers.tsx
- size: line
- cause: literal labels override RAC localization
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
