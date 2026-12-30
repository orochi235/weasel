## A range stops tracking CSS direction changes when caller styles disable transitions
- where: packages/ui/src/components/InlineRange/rangeFlow.ts:51 (useRangeFlow)
- scenario: An InlineRange with `style={{ transition: 'none' }}` begins LTR. Changing the inherited direction to RTL through a stylesheet without rendering the range immediately reverses the native thumb. The fill and marks still run from the left because the hook's only signal between renders is a border-color transition. The paint should follow the thumb under the same computed direction.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineRange/InlineRange.module.css
- size: design
- cause: flow invalidation depends on a caller-overridable transition
- confidence: sure

## A range inside a disabled fieldset can consume Escape as an editable drag
- where: packages/ui/src/components/InlineRange/rangeSession.ts:155 (onPress)
- scenario: Put an InlineRange with onValueChange inside a disabled native fieldset in a dialog. Browsers such as Chromium still dispatch pointerdown on disabled controls. Press the slider and hit Escape before releasing. The range sees held=false because no HoldProps were supplied, opens a live session and consumes Escape. The native slider cannot edit, so the dialog should receive Escape.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineRange/useRangeEdit.ts
- size: function
- cause: press eligibility ignores effective native disabledness
- confidence: likely

## A vetoed press still takes ownership of Escape
- where: packages/ui/src/components/InlineRange/rangeSession.ts:155 (onPress)
- scenario: An InlineRange in a dialog has onValueChange and an onPointerDown that calls preventDefault to veto a press. Press the thumb, then hit Escape while the button is down. The native target listener starts a live session before the React handler runs, and nothing rechecks the veto when Escape arrives. The range consumes Escape even though it has no accepted drag. The release-click path already honors the same veto.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineRange/InlineRange.tsx
- size: function
- cause: the preventDefault check only guards the release click
- confidence: sure

## A press that began read-only can call the caller's release and click handlers
- where: packages/ui/src/components/InlineRange/InlineRange.tsx:111 (InlineRange)
- scenario: Press a focusable read-only range, then remove readOnly before releasing over the range. The session keeps the press dead, yet the enabled render restores the caller's onPointerUp, onMouseUp and onClick. These handlers can act on a press whose start the caller never received. The held-range handler contract drops the press through release.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineRange/rangeSession.ts, packages/ui/src/components/InlineRange/useRangeEdit.ts
- size: design
- cause: release handlers are gated by current props instead of the press's state
- confidence: sure

## A value key can commit an unset range after an intervening hold
- where: packages/ui/src/components/InlineRange/rangeSession.ts:219 (hold)
- scenario: Press Home on a focused unset range already at its minimum. Before keyup, toggle readOnly on and then off, keeping focus on the same input. The hold kills pending pointer work but leaves the armed key intact, so keyup commits the minimum from the key sequence that crossed the hold. A value edit pending when the control becomes held should be dropped.
- evidence: read
- severity: low
- fix:
- size: line
- cause: entering a hold leaves a pending in-place key armed
- confidence: sure

## Files read

packages/ui/src/components/InlineRange/InlineRange.module.css
packages/ui/src/components/InlineRange/InlineRange.stories.module.css
packages/ui/src/components/InlineRange/InlineRange.stories.tsx
packages/ui/src/components/InlineRange/InlineRange.tsx
packages/ui/src/components/InlineRange/index.ts
packages/ui/src/components/InlineRange/pressedRanges.ts
packages/ui/src/components/InlineRange/rangeFlow.ts
packages/ui/src/components/InlineRange/rangeSession.ts
packages/ui/src/components/InlineRange/thumbValue.ts
packages/ui/src/components/InlineRange/useRangeEdit.ts

<!-- done: 5 findings, files read: 10 -->
