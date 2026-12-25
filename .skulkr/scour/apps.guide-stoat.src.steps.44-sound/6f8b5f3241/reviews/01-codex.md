## A snap click dropped by the engine still appears in Booked
- where: apps/guide-stoat/src/steps/44-sound/click.ts:25 (bookClick)
- scenario: With Sound enabled and its context still waiting for a press, take hold of a snap before the context resumes. The audio engine drops the note as locked, but the snap subscription inserts a Click row with a future time as if it were accepted.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/44-sound/SnapClick.tsx
- size: function
- cause: the booking log ignores the voice drop
- confidence: sure

## A failed audio resume leaves a rejected promise unhandled
- where: apps/guide-stoat/src/steps/44-sound/engine.ts:52 (useSoundEngine)
- scenario: Press Sound in a browser that rejects the context resume while the engine is live. The audio engine propagates the rejection, the page emits an unhandled rejection, and the toggle stays pressed without communicating the start failure.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/44-sound/Sound.tsx
- size: function
- cause: unlock is started without a rejection handler
- confidence: sure

## The last-booked readout survives replacement of the audio clock
- where: apps/guide-stoat/src/steps/44-sound/patternInstrument.tsx:27 (PatternPanel)
- scenario: Play until a note appears, turn Sound off, then turn it on again without pressing Play. The booking table is empty and the new engine has booked no steps, but the pattern still shows the old engine's step, note and lead time.
- evidence: read
- severity: low
- size: function
- cause: readout state is independent of the engine lifetime
- confidence: sure

## Widening the log can collapse the canvas on a phone
- where: apps/guide-stoat/src/steps/44-sound/Sound.css:43 (.sound-panel)
- scenario: At a 360 CSS pixel viewport, drag Resize log toward its supported 360 pixel maximum. The log refuses to shrink and its width alone consumes the viewport, while the layout also needs room for the outer padding, borders and handle. The canvas pane can shrink to zero and the log spills out of the row. The resize should preserve space for the canvas or reflow the panes.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/44-sound/Sound.tsx
- size: design
- cause: the allowed log width is independent of the available pane width
- confidence: sure

## An audio interruption displays the instructions for sound being off
- where: apps/guide-stoat/src/steps/44-sound/Sound.tsx:53 (statusOf)
- scenario: An OS audio interruption changes the live context to interrupted. The statechange listener updates the readout to “Off: press Sound to start,” although Sound is still pressed and following those instructions disposes the engine. The status should identify the interruption.
- evidence: read
- severity: low
- size: line
- cause: interrupted contexts fall through to the disabled message
- confidence: sure

## Files read

apps/guide-stoat/src/steps/44-sound/BookingLog.tsx
apps/guide-stoat/src/steps/44-sound/PatternLab.tsx
apps/guide-stoat/src/steps/44-sound/SnapClick.tsx
apps/guide-stoat/src/steps/44-sound/Sound.css
apps/guide-stoat/src/steps/44-sound/Sound.tsx
apps/guide-stoat/src/steps/44-sound/bookings.ts
apps/guide-stoat/src/steps/44-sound/click.ts
apps/guide-stoat/src/steps/44-sound/engine.ts
apps/guide-stoat/src/steps/44-sound/pattern.ts
apps/guide-stoat/src/steps/44-sound/patternInstrument.tsx

<!-- done: 5 findings, files read: 10 -->
