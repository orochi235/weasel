## Snap clicks can appear in Booked when the engine dropped them
- where: apps/guide-stoat/src/steps/44-sound/click.ts:24 (bookClick)
- scenario: With Sound still toggled on, a snap occurs while the audio context is suspended, such as during a drag after the browser interrupts audio. The snap listener still calls bookClick. The engine drops the note immediately when the context is not running, but Booked adds a Click row with a scheduled time. A rejected note should produce no booking row.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/44-sound/SnapClick.tsx
- size: function
- cause: unconditional logging of rejected notes
- confidence: sure

## Restarting Sound leaves the previous audio session in the pattern readout
- where: apps/guide-stoat/src/steps/44-sound/patternInstrument.tsx:27 (PatternPanel)
- scenario: Play the pattern until a step appears, turn Sound off, then turn Sound back on. Booked is empty and the new engine has never booked a step, but Last booked still shows the old session's Step, Note, and Ahead until playback starts. The readout should reset when the booking session resets.
- evidence: read
- severity: low
- size: function
- cause: readout state outlives its booking session
- confidence: sure

## The booking log can squeeze the canvas out of the example
- where: apps/guide-stoat/src/steps/44-sound/Sound.css:43 (.sound-panel)
- scenario: At a 360 px phone viewport, widen the log to its allowed 360 px maximum, or narrow a desktop window after doing so. The unshrinkable log alone needs 360 px, before the example padding, border, and resize handle. The canvas is allowed to shrink to zero, leaving no surface to drag on. The layout should keep the canvas usable when the wide log and canvas cannot fit side by side.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/44-sound/Sound.tsx
- size: design
- cause: fixed pane minimums with no narrow layout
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

<!-- done: 3 findings, files read: 10 -->
