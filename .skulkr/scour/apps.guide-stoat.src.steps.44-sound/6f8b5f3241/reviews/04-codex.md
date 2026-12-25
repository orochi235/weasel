## The booking log can squeeze the canvas out of the standalone chapter
- where: apps/guide-stoat/src/steps/44-sound/Sound.css:42 (.sound-panel)
- scenario: Open chapter 44 directly in a 320 CSS-pixel-wide window → the 260 px log plus padding and the resize handle leave less than the 42 px needed to reach the first box at the opening view. Widen the log to its 360 px maximum and the canvas can collapse to zero width. The chapter should keep the canvas usable when the two panes cannot fit side by side.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/44-sound/Sound.tsx
- size: design
- cause: fixed log width with no space reserved for the canvas
- confidence: sure

## The lab shows a previous engine’s last booking after the shared log is cleared
- where: apps/guide-stoat/src/steps/44-sound/patternInstrument.tsx:27 (PatternPanel)
- scenario: Turn sound on, play the pattern, turn sound off, and turn it on again → Booked clears and the new engine starts with no bookings, but Last booked still shows the old step, note, and lead time until the next Play. The readout should be empty for the fresh engine.
- evidence: read
- severity: low
- fix:
- size: function
- cause: booking state has no engine identity
- confidence: sure

## A snap can be logged even though the engine drops the click
- where: apps/guide-stoat/src/steps/44-sound/SnapClick.tsx:30 (SnapClick)
- scenario: A drag snaps while its audio context is still suspended, such as during an asynchronous resume after returning to the tab → the voice API drops the click but the Booked grid still claims it was booked 10 ms ahead. A dropped click should leave no booking row.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/44-sound/click.ts
- size: function
- cause: every play attempt is recorded as a successful booking
- confidence: sure

## Play can advance the pattern before the context can accept notes
- where: apps/guide-stoat/src/steps/44-sound/patternInstrument.tsx:37 (PatternPanel)
- scenario: Press Play while the toolbar still says Waiting for a press and the browser has yet to finish resuming → the scheduler can run the time-zero step, the voice API drops C4, and the panel still records C4 and advances. Starting should wait for a running context so the first booked step is audible.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/44-sound/Sound.tsx, apps/guide-stoat/src/steps/44-sound/engine.ts, apps/guide-stoat/src/steps/44-sound/pattern.ts
- size: function
- cause: controls treat engine allocation as audio readiness
- confidence: sure

## Turning sound off retains the stopped player and its closed engine
- where: apps/guide-stoat/src/steps/44-sound/pattern.ts:37 (usePattern)
- scenario: Play the pattern and turn sound off without first stopping Play → engine disposal stops the audio, but the mounted panel keeps the old player and engine in held state indefinitely unless the reader plays again or leaves. Dropping the engine should also drop the player and its references to disposed audio and voice objects.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cleanup follows held state and never clears it on engine replacement
- confidence: sure

## Interrupted audio shows a startup prompt whose button turns sound off
- where: apps/guide-stoat/src/steps/44-sound/Sound.tsx:53 (statusOf)
- scenario: After enabling sound, a browser reports an interrupted context after an audio interruption → the status says Off and instructs the reader to press Sound to start. The button is still pressed and its handler instead disposes the engine. The prompt should reflect the existing engine and its waiting state.
- evidence: read
- severity: low
- fix:
- size: function
- cause: interrupted state falls through to the no-engine prompt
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

<!-- done: 6 findings, files read: 10 -->
