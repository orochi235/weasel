## The booking log can shrink the pattern lab as notes arrive
- where: apps/guide-stoat/src/steps/44-sound/Sound.css:22 (.sound-top)
- scenario: Drag the canvas seam to its 160px minimum, then play the pattern until all six rows are populated → the top flex row can grow to fit the log's header and rows, consuming the lab's height. The canvas seam should determine the top row's height and the booking log should scroll inside that height.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/44-sound/Sound.tsx
- size: line
- cause: unbounded flex cross size
- confidence: sure

## Widening the log can collapse the canvas to zero width
- where: apps/guide-stoat/src/steps/44-sound/Sound.css:43 (.sound-panel)
- scenario: Widen the log to 360px and then narrow the window to 360px → the nonshrinking log plus the seam and padding exceed the available width, and the flexible canvas pane collapses. Horizontal page scrolling can expose the overflowing log but cannot recover the canvas because its allocated width is zero.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/44-sound/Sound.tsx
- size: function
- cause: log width bounded independently of available space
- confidence: sure

## The pattern readout shows a note from an earlier audio session
- where: apps/guide-stoat/src/steps/44-sound/patternInstrument.tsx:27 (PatternPanel)
- scenario: Play until a note appears, turn Sound off, then turn it back on without pressing Play → the booking log is empty and the new engine has booked nothing, but Last booked still displays the previous engine's step, note and lead time.
- evidence: read
- severity: low
- size: function
- cause: readout state outlives the audio session
- confidence: sure

## Turning sound off retains the previous player and engine
- where: apps/guide-stoat/src/steps/44-sound/pattern.ts:37 (usePattern)
- scenario: Start the pattern, turn Sound off using the toolbar, then keep using the chapter without starting another pattern → the engine is disposed, but the mounted trial retains the old player and engine, including the engine closures and audio context, until another pattern starts or the trial unmounts.
- evidence: read
- severity: low
- size: function
- cause: engine replacement masks held state without clearing it
- confidence: sure

## The log reports a click even when the audio engine drops it
- where: apps/guide-stoat/src/steps/44-sound/click.ts:25 (bookClick)
- scenario: Turn sound on, then snap a drag while the audio context is suspended or interrupted → the voice launcher drops the note immediately because the context is not running. The Booked panel still shows a Click with a 10 ms lead time.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/44-sound/SnapClick.tsx
- size: function
- cause: the click booking is logged unconditionally
- confidence: sure

## An interrupted context displays instructions for an engine that is off
- where: apps/guide-stoat/src/steps/44-sound/Sound.tsx:53 (statusOf)
- scenario: On Safari, interrupt a running audio session by switching apps → the context can report interrupted while the engine still exists. The toolbar says “Off: press Sound to start” while Sound remains pressed, and following the prompt disposes the engine.
- evidence: read
- severity: low
- size: line
- cause: interrupted falls through to the no-engine status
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
