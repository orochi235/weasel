## Releasing a different key commits an unset range
- where: packages/ui/src/components/InlineRange/rangeSession.ts:184 (createInPlace)
- scenario: On an unset range already at its minimum, hold Home, then press and release Shift while Home is still down. The Shift keyup consumes the armed Home and commits the value. The in-place edit should wait for Home's keyup.
- evidence: read
- severity: low
- fix: packages/ui/src/components/InlineRange/rangeSession.ts
- size: function
- cause: keyup is not matched to the pending key
- confidence: sure

## An unset range keeps a pending key step after focus leaves
- where: packages/ui/src/components/InlineRange/rangeSession.ts:132 (onBlur)
- scenario: On an unset range at its minimum, hold Home, Tab to the next control, and release Home there. Return by Shift+Tab. Releasing Tab or Shift on the range commits the old Home step even though the user only returned focus. Leaving the range should discard the unfinished in-place step.
- evidence: read
- severity: low
- fix: packages/ui/src/components/InlineRange/rangeSession.ts
- size: line
- cause: element blur leaves the in-place key armed
- confidence: sure

## A no-motion key step is lost on the first key after window blur
- where: packages/ui/src/components/InlineRange/rangeSession.ts:127 (onKey)
- scenario: Start dragging an unset range whose controlled fallback is at the minimum, switch windows, release the mouse outside the document, and return focus by keyboard without moving the mouse. Press Home on the range. The first Home clears the old press but never arms the in-place key step, so its release leaves the range unset. The next Home commits at the minimum.
- evidence: read
- severity: low
- fix: packages/ui/src/components/InlineRange/rangeSession.ts
- size: line
- cause: blur recovery skips registration of the recovering key
- confidence: sure

## A native-only drag can resume after the range was held
- where: packages/ui/src/components/InlineRange/rangeSession.ts:152 (hold)
- scenario: Drag an enabled range using only its native onChange handler, as in the property-row story. Set readOnly during the drag, then clear readOnly before release, for example from keyboard shortcuts. The original press stays plain, so subsequent native input from the same drag reaches the caller after the hold clears. A press interrupted by a hold should stay dead through release.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineRange/rangeSession.ts
- size: line
- cause: hold invalidates only presses with edit callbacks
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

<!-- done: 4 findings, files read: 10 -->
