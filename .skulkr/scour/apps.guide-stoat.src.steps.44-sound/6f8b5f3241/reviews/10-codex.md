## A late pattern note is logged at a time it cannot have sounded
- where: apps/guide-stoat/src/steps/44-sound/pattern.ts:65 (usePattern)
- scenario: Play at 120 bpm and stall the main thread across a scheduled note by 50 ms. The pattern player skips only when it is more than one step (250 ms) late, so it still plays that note. The engine clamps the note's requested start to the current audio clock, but the callback logs the original time and about -50 ms of lead. The Booked log and Last booked readout should report the timing of the booking they describe.
- evidence: read
- severity: low
- fix: packages/audio/src/patternPlayer.ts, packages/audio/src/createAudioEngine.ts
- size: design
- cause: the step callback exposes the nominal step time only
- confidence: sure

## The opening view crops the first page in a phone-width frame
- where: apps/guide-stoat/src/steps/44-sound/Sound.tsx:30 (SoundApp)
- scenario: Open the example in the 375 px frame used by its narrow-frame browser test. The split gives roughly half the width to the log, but the fixed opening view draws the 600-unit first page at 420 px plus its left inset. The right side of the page is outside the canvas on entry, even though the opening view is meant to show the whole first page.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/44-sound/Sound.tsx
- size: function
- cause: fixed initial zoom applied to a responsive canvas pane
- confidence: sure

## Switching straight between snap targets skips the new target's click
- where: apps/guide-stoat/src/steps/44-sound/SnapClick.tsx:30 (SnapClick)
- scenario: Drag a box along an active vertical alignment and let it acquire a horizontal alignment as well. The snap session reports true both before and after because at least one constraint holds in both frames. The new horizontal alignment takes hold and adds its guide, but the click only runs on a false-to-true transition of the aggregate flag.
- evidence: read
- severity: low
- fix: packages/core/src/domains/snap/session2d.ts, packages/core/src/domains/snap/outcomeStore.ts
- size: design
- cause: aggregate held flag omits individual snap acquisitions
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
