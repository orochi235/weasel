## Pattern log reports timestamps the engine has already replaced
- where: apps/guide-stoat/src/steps/44-sound/pattern.ts:65 (usePattern)
- scenario: Turn Sound on and press Play. The player's first step is scheduled at the current audio time. If the audio clock advances before the engine launches its note, the engine clamps the note to the later clock time, but the readout and Booked table report the earlier step time and can show negative lead. The same happens when a scheduler pass arrives less than one step late. The readouts should report the note's actual booking time and lead.
- evidence: read
- severity: low
- fix: packages/audio/src/patternPlayer.ts
- size: design
- cause: step deadline reported as voice booking time
- confidence: sure

## Narrow embeds crop the first page on opening
- where: apps/guide-stoat/src/steps/44-sound/Sound.tsx:115 (SoundApp)
- scenario: Open the chapter in a 390px-wide embed. The two-pane split leaves less than 200px for the canvas but the fixed 70% view needs 434px to show the 600-unit first page with its left inset. The view opens with the right-hand boxes clipped instead of showing the first page whole as described by START_VIEW.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed introductory zoom ignores canvas width
- confidence: sure

## The pattern controls disappear in a short viewport
- where: apps/guide-stoat/src/steps/44-sound/Sound.css:55 (.sound-lab)
- scenario: Open chapter 44 in a short window, or drag the canvas seam to 320px and then shorten the window below the canvas and toolbar's combined height. The nonshrinking canvas row consumes the available height and the lab wrapper can shrink to zero. Labkit fills that wrapper and scrolls internally, so scrolling the outer step cannot expose the Play and Tempo controls. The lab needs a usable height that can be reached by scrolling the step.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: empty minimum height for nested scroll container
- confidence: sure

## Sound initialization can throw outside the toolbar's failure handling
- where: apps/guide-stoat/src/steps/44-sound/engine.ts:65 (useSoundEngine)
- scenario: Press Sound in a browser that refuses to construct another AudioContext because its audio resources are exhausted. The constructor throws synchronously before unlock or a status update. The toolbar stays at its initial prompt and the event handler reports an uncaught error, instead of telling the reader that audio could not start.
- evidence: read
- severity: low
- fix:
- size: function
- cause: failure handling starts after context creation
- confidence: likely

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
