## The wheel steps once per wheel event whatever its delta, so a trackpad scroll runs the value away
- where: packages/ui/src/components/NumberField/UnitField.tsx:241 (useWheelSteps)
- scenario: focus a UnitField and two-finger scroll on a macOS trackpad. Each pixel-mode wheel event (dozens per gesture, plus momentum events after the fingers lift) takes a full step, so a short flick moves the value by tens of steps where a mouse notch moves one. The handler should add up `deltaY` (line mode normalized as `WHEEL_LINE_PX` does elsewhere) and step once per notch-sized amount.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/NumberField/UnitField.tsx
- size: function
- cause: only the sign of deltaY is used
- confidence: likely

## A held stepper keeps repeating when the window loses focus mid-hold
- where: packages/ui/src/components/NumberField/Steppers.tsx:51 (Stepper)
- scenario: hold the ▲ stepper and Cmd+Tab away (or a dialog takes focus) with the pointer still over the button. No pointerup, pointerleave or pointercancel arrives, so `createStepRepeat` keeps stepping every 60 ms and runs the value to its bound, or forever if it has no bound. The hold should also end on window `blur` and on `lostpointercapture`, or capture the pointer.
- evidence: read
- severity: low
- fix: packages/ui/src/components/NumberField/Steppers.tsx, packages/ui/src/components/NumberField/useStepRepeat.ts
- size: function
- cause: release only heard from pointer events on the button
- confidence: likely

## UnitField's `ref` is a plain prop, which React 18 strips, though the package's peer range allows 18
- where: packages/ui/src/components/NumberField/UnitField.tsx:96 (UnitFieldProps.ref / UnitField)
- scenario: under React 18 (`peerDependencies.react: ">=18"`), `<UnitField ref={r} />` hands nothing to `useObjectRef(ref)`, since React 18 does not pass `ref` to a function component, so `r.current` stays null and the doc's "Receives the `<input>`, to move focus to it" fails silently (with a dev warning). NumberField uses `forwardRef` for this reason; UnitField should too, or the peer range should say 19.
- evidence: read
- severity: low
- size: function
- cause: ref-as-prop needs React 19
- confidence: likely

## A disabled UnitField still submits its value with the form
- where: packages/ui/src/components/NumberField/UnitField.tsx:146 (UnitField)
- scenario: `<UnitField name="w" disabled value={3} …/>` in a form. The hidden `<input name="w">` is never disabled, so submitting the form sends `w=3`, whereas a native disabled input and RAC's `NumberField` (which disables its hidden input) send nothing. The hidden input should take `disabled` when the hold is `disabled`.
- evidence: read
- severity: low
- size: line
- cause: hidden input ignores the hold
- confidence: likely

## A draft typed before the field turns refusing still commits on blur or idle
- where: packages/ui/src/components/NumberField/useUnitTyping.ts:93 (leave) and :56 (idle settle)
- scenario: type `40` into a UnitField and, before blur, have its hold switch to disabled or read-only (the node is locked, or a `readOnly` scope wraps it). `spin` and `spent` refuse while `disabled`, but `leave` and the idle settle never check it, so blur (or the 800 ms pause) still calls `onChange(40)` on a field that now refuses input. They should drop the draft, as Escape does, when `disabled`.
- evidence: read
- severity: low
- size: function
- cause: commit paths skip the disabled check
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

<!-- done: 5 findings, files read: 10 -->
