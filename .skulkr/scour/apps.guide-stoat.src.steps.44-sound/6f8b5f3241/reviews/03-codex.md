## The log can squeeze the canvas down to zero width
- where: apps/guide-stoat/src/steps/44-sound/Sound.css:43 (.sound-panel)
- scenario: Widen the log to 360 px and narrow the chapter pane below that width. The log refuses to shrink and the stage can shrink to zero, leaving the canvas unusable and the row wider than its container. The layout must leave usable space for the canvas or reflow the two panes.
- evidence: read
- severity: medium
- size: function
- cause: fixed nonshrinking sidebar beside a zero-minimum canvas
- confidence: sure

## Booking rows can push the canvas resize seam away from the canvas
- where: apps/guide-stoat/src/steps/44-sound/Sound.css:22 (.sound-top)
- scenario: Drag the canvas down to 160 px and fill the log with six bookings. The row is sized by the taller panel, including its heading and grid, so the seam sits below a blank area under the canvas. The panel is supposed to scroll within the chosen canvas height.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/44-sound/Sound.tsx
- size: function
- cause: no height constraint on the log row
- confidence: likely

## Interrupted audio is reported as switched off
- where: apps/guide-stoat/src/steps/44-sound/Sound.tsx:53 (statusOf)
- scenario: Interrupt the active audio session on a browser exposing the interrupted state, for example by switching apps on iOS. The status tells the reader to press Sound to start while the button is still pressed. Following that instruction disposes the live engine. The status should report the interruption and agree with the button's action.
- evidence: read
- severity: low
- size: line
- cause: active interrupted state falls through to the off message
- confidence: sure

## A dropped snap click is logged as booked
- where: apps/guide-stoat/src/steps/44-sound/click.ts:25 (bookClick)
- scenario: Take hold of a snap while the engine exists but its context is still suspended or interrupted. The engine drops the note because the context is not running, but the log shows a click scheduled 10 ms ahead. The booking log should omit the dropped note.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/44-sound/SnapClick.tsx
- size: function
- cause: presence of the engine is treated as successful scheduling
- confidence: sure

## An unlock rejection escapes the Sound button
- where: apps/guide-stoat/src/steps/44-sound/engine.ts:52 (useSoundEngine)
- scenario: Press Sound when the browser rejects the context's resume request, for example with a resource-related resume failure. AudioEngine.unlock propagates that rejection while the engine is live. The click handler floats the promise and leaves the UI with a pressed button and no error or recovery feedback.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/44-sound/Sound.tsx
- size: function
- cause: ignored asynchronous startup failure
- confidence: sure

## Play can discard the first note while reporting it as booked
- where: apps/guide-stoat/src/steps/44-sound/patternInstrument.tsx:37 (PatternPanel)
- scenario: Press Play while the Sound toolbar says “Waiting for a press” and the gesture's resume is still pending. The player starts at the current audio time, and its scheduler can fire step one before the context resumes. The engine drops the note but the step callback updates both readouts and advances the pattern. Playback should start with the first note once the engine is ready.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/44-sound/pattern.ts
- size: function
- cause: pattern startup checks engine existence without waiting for audio readiness
- confidence: sure

## The lab shows a booking from the previous engine after the log is cleared
- where: apps/guide-stoat/src/steps/44-sound/patternInstrument.tsx:27 (PatternPanel)
- scenario: Play until a step appears, then switch Sound off and back on without pressing Play again. The Booked log is empty and the new engine has booked nothing, but Last booked still displays the old engine's step, note, and timing. Both readouts should describe the same engine session.
- evidence: read
- severity: low
- size: function
- cause: last booking state persists across engine replacement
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
<!-- done: 7 findings, files read: 10 -->
