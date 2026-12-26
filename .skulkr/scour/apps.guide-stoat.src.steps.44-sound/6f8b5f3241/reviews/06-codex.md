## The pattern lab can lose all usable height in a short frame
- where: apps/guide-stoat/src/steps/44-sound/Sound.css:53 (.sound-lab)
- scenario: Open the example in a short landscape viewport and drag the canvas to 320 px. The fixed-height canvas, toolbar, seam, gaps, and padding can use the entire step height. The lab then receives zero height, leaving no usable pane for Play and Tempo. The outer step's scrollbar allows scrolling past the canvas but cannot give the lab a usable height.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: The lab has no minimum usable height.
- confidence: likely

## The initial camera crops the first page in a narrow frame
- where: apps/guide-stoat/src/steps/44-sound/Sound.tsx:115 (SoundApp)
- scenario: Open the chapter in a 400 px wide frame. The split gives the canvas roughly half of the available width, but the fixed 70% view paints the 600-unit first page 420 CSS px wide before its left inset. The right half starts outside the canvas even though the initial view is meant to show the whole first page.
- evidence: read
- severity: low
- fix:
- size: function
- cause: The initial view ignores the canvas pane's available width.
- confidence: sure

## A synchronous audio initialization failure escapes the Sound button
- where: apps/guide-stoat/src/steps/44-sound/engine.ts:65 (useSoundEngine)
- scenario: Press Sound in a browser or WebView where constructing an AudioContext throws, such as when the context limit is reached. The handler throws before the unlock rejection handler is attached or any status changes, so the toolbar still invites the reader to press Sound with no explanation. The toolbar should report the startup failure.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Error handling starts after synchronous engine construction.
- confidence: sure

## The first pattern note starts without scheduling lead time
- where: apps/guide-stoat/src/steps/44-sound/pattern.ts:48 (usePattern)
- scenario: Press Play while audio is running. The default player start time is the current audio clock, but the scheduler books the note in a later microtask. If the audio clock advances a render quantum before that booking, the first note is already late and the log can show negative Ahead. Starting with a small positive lead would let the scheduler hand the first note to the audio thread before its intended start.
- evidence: read
- severity: low
- fix:
- size: line
- cause: The initial pattern deadline is the current clock time.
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

<!-- done: 4 findings, files read: 10 -->
