## A short frame can collapse the pattern lab to zero height
- where: apps/guide-stoat/src/steps/44-sound/Sound.css:53 (.sound-lab)
- scenario: Open the step in a short embed or drag the canvas to 320 px in a frame just taller than the canvas. The nonshrinking canvas row, toolbar, seam, padding, and gaps consume the available height. The lab flex item can then be zero-height, and the lab shell's max-height of 100% constrains its scrollport to that height. Scrolling the outer step does not give the Play and Tempo controls a usable pane. The lab needs usable height even when the whole example has to scroll.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: zero minimum height in a fixed-height column
- confidence: sure

## The log divider moves opposite the pointer in a right-to-left embed
- where: apps/guide-stoat/src/steps/44-sound/Sound.tsx:122 (SoundApp)
- scenario: Mount Sound under dir="rtl", as the Stoat layout tests do for other steps, and drag the log seam right from a width between its limits. The log is on the physical left, so it should widen and its seam should follow the pointer. The unconditional invert makes it shrink and moves the seam left. The arrow keys likewise move the seam opposite their physical direction.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed drag inversion for a direction-sensitive flex row
- confidence: sure

## The starting view crops the first page in the guide's phone-width frame
- where: apps/guide-stoat/src/steps/44-sound/Sound.tsx:30 (START_VIEW)
- scenario: Open the step at 375 px wide, the width used by its narrow-frame test. The log and separator leave roughly half that width for the canvas, but the 600 px page still draws 420 px wide at the fixed initial scale. The first page and its right-hand boxes start offscreen despite the opening view specifying the first page whole.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed initial scale without fitting the measured canvas
- confidence: sure

## The single-pattern lab lets cloned trials play into the same unlabeled log
- where: apps/guide-stoat/src/steps/44-sound/PatternLab.tsx:16 (PatternLab)
- scenario: Use the trial title bar's Clone trial action, give the clone a different tempo, and press Play in both trials. Hiding the lab header leaves that action available, and each trial owns a separate player on the same engine. The Booked log interleaves rows with identical note and step labels and no trial identity, so it no longer shows a sequence the reader can match to the example's one tempo and step readout. The example declares one trial, but it can reopen with several because the clones are persisted.
- evidence: read
- severity: low
- fix:
- size: design
- cause: hiding the lab header leaves trial creation available
- confidence: sure

## The pattern log reports a past timestamp for a note booked to start now
- where: apps/guide-stoat/src/steps/44-sound/pattern.ts:65 (usePattern)
- scenario: While the default 120 bpm pattern plays, a main-thread stall makes the scheduler fire a step 80 ms after its requested time. The player does not skip because an eighth-note step is 250 ms, and the audio engine clamps the note's booking time to its current clock. The log and trial readout still use the requested timestamp and show about −80 ms of lead. The At column is described as when the note sounds, so it should show the effective booking time, with the lead measured against the clock at booking.
- evidence: read
- severity: medium
- fix: packages/audio/src/patternPlayer.ts
- size: function
- cause: nominal sequencer time used as the effective voice time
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
