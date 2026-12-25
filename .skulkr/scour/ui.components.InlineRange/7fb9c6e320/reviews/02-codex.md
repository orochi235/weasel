## A native-only drag resumes after a temporary hold
- where: packages/ui/src/components/InlineRange/rangeSession.ts:151 (hold)
- scenario: Start dragging an InlineRange controlled by its native onChange, as in InAPropertyRow, then turn readOnly on and back off before releasing. The session stays plain, so subsequent moves reach the caller and change its value. A press held partway through must stay dead until release.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hold only transitions live presses
- confidence: sure

## Canceling a drag can reinstall document listeners after unmount
- where: packages/ui/src/components/InlineRange/rangeSession.ts:102 (track)
- scenario: A host uses flushSync to close and unmount its property editor from onValueCancel. Preview a drag and press Escape. letGo invokes onValueCancel, unmount cleanup sees press already cleared, and the Escape callback then installs a dead pointer session and adds the detached input to PRESSED. Those references can persist when release lands outside the document. Unmount should leave no session or pressed entry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancellation invokes caller before restarting tracking without a lifecycle check
- confidence: sure

## Releasing a different key commits an unset range
- where: packages/ui/src/components/InlineRange/rangeSession.ts:184 (createInPlace.onKeyUp)
- scenario: Focus an unset range at its minimum, hold Shift, press and hold Home, then release Shift. The Shift keyup commits the minimum and clears the pending Home edit, even though Home has not been released.
- evidence: read
- severity: low
- fix:
- size: line
- cause: pending keydown is consumed by any keyup
- confidence: sure

## An unset range can commit a key after focus leaves and returns
- where: packages/ui/src/components/InlineRange/rangeSession.ts:132 (onBlur)
- scenario: Press and hold Home on an unset range at min, then move focus away and back before releasing Home, for example through an application's temporary focus trap. The Home keyup commits the old step even though the range lost focus before the step finished.
- evidence: read
- severity: low
- fix:
- size: function
- cause: blur leaves the pending no-movement key armed
- confidence: sure

## The first no-movement key after a lost press fails to set an unset range
- where: packages/ui/src/components/InlineRange/rangeSession.ts:127 (onKey)
- scenario: Press an unset range at its minimum, switch windows before the document sees release, release elsewhere, then return and press Home while the slider retains focus. The first Home clears the unknown press but never arms the keyup fallback, and the browser sends no input at min. The minimum should commit on that Home step.
- evidence: read
- severity: low
- fix:
- size: line
- cause: blur recovery skips in-place key tracking
- confidence: sure

## A temporarily held press stops blocking property-row steps before release
- where: packages/ui/src/components/InlineRange/rangeSession.ts:108 (track)
- scenario: Drag a PropertyNumberField's InlineRange, disable the row, and re-enable it while the button is still down. Its dead session still prevents the native ArrowRight default, but its pressed mark was cleared at the hold and is never restored. SliderTrack's own key handler checks pressedRangeIn through p.pressed() and can commit the arrow step while the old press still owns the track.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pressed registry snapshots hold state without updating when the hold lifts
- confidence: sure

## A prevented native press can still commit an unset value on click
- where: packages/ui/src/components/InlineRange/rangeSession.ts:90 (letGo)
- scenario: Give an unset InlineRange an onMouseDown that prevents the native slider action and an onValueChange that writes the value. Click the thumb. Preventing mousedown does not prevent click, and the fallback interprets the absence of input as a successful no-movement edit. The value should stay unset when the caller vetoes the press.
- evidence: read
- severity: low
- fix:
- size: function
- cause: click fallback ignores cancellation of the native press default
- confidence: likely

## A CSS-only direction change can put the fill and marks opposite the thumb
- where: packages/ui/src/components/InlineRange/rangeDirection.ts:14 (useRangeDirection)
- scenario: A media query, or an ancestor class updated outside the slider's React subtree, switches computed direction from ltr to rtl while the HTML direction stays ltr. The native thumb moves to the right at min immediately. The fill and marks still start on the left until InlineRange happens to render again.
- evidence: read
- severity: low
- fix: packages/ui/src/components/InlineRange/InlineRange.module.css
- size: design
- cause: computed direction is sampled only after React renders
- confidence: sure

## A vertical native range still paints horizontal fill and mark positions
- where: packages/ui/src/components/InlineRange/InlineRange.tsx:36 (marksStyle)
- scenario: Give the native range style={{ writingMode: 'vertical-rl', width: 24, height: 160 }}, value={25}, and marks={[0.25]}. On browsers that orient the native thumb along the vertical inline axis, the quarter mark and fill boundary still vary along the box's horizontal axis. They should meet the thumb at the quarter position on the vertical track.
- evidence: read
- severity: low
- fix: packages/ui/src/components/InlineRange/InlineRange.module.css, packages/ui/src/components/InlineRange/rangeDirection.ts
- size: design
- cause: fill and mark geometry hard-codes horizontal coordinates
- confidence: sure

## Files read

packages/ui/src/components/InlineRange/InlineRange.module.css
packages/ui/src/components/InlineRange/InlineRange.stories.module.css
packages/ui/src/components/InlineRange/InlineRange.stories.tsx
packages/ui/src/components/InlineRange/InlineRange.tsx
packages/ui/src/components/InlineRange/index.ts
packages/ui/src/components/InlineRange/pressedRanges.ts
packages/ui/src/components/InlineRange/rangeDirection.ts
packages/ui/src/components/InlineRange/rangeSession.ts
packages/ui/src/components/InlineRange/thumbValue.ts
packages/ui/src/components/InlineRange/useRangeEdit.ts

<!-- done: 9 findings, files read: 10 -->
