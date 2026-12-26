## Short frames can make the pattern controls unreachable
- where: apps/guide-stoat/src/steps/44-sound/Sound.css:53 (`.sound-lab`)
- scenario: Open the example in a short browser window and drag the canvas height to 320 px. When the toolbar, canvas, handle and spacing use the available height, the lab flex item can shrink to zero. Lab sets its root height to 100% and scrolls inside its own bounded panes, so scrolling the outer chapter can reach the canvas but cannot expose a usable Play or Tempo pane. The example needs to preserve usable space for the lab in a scrollable chapter.
- evidence: read
- severity: medium
- size: line
- cause: zero minimum height for an interactive pane in a fixed-height column
- confidence: sure

## The pattern can report a past time as the time a note sounds
- where: apps/guide-stoat/src/steps/44-sound/pattern.ts:65 (`usePattern`)
- scenario: Press Play and let the audio clock advance a render quantum between the initial `player.start()` and the scheduler building its first note. The player starts at the current clock time and reports that original timestamp, while the synth starter clamps a past time to the clock at node creation. Booked and Last booked can show a negative lead and Booked shows the original target as the note's sound time. Display the requested time as a target and indicate lateness, or report the effective start time.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/44-sound/BookingLog.tsx, apps/guide-stoat/src/steps/44-sound/patternInstrument.tsx
- size: design
- cause: nominal schedule time presented as actual start time
- confidence: sure

## The Sound button drops synchronous audio startup failures
- where: apps/guide-stoat/src/steps/44-sound/engine.ts:65 (`useSoundEngine`)
- scenario: Open the step in a webview that does not expose `AudioContext`, then press Sound. The engine constructor calls `new AudioContext()` and throws from the click handler before the unlock rejection handler exists. The status stays at “Off: press Sound to start” and each press throws again. The status should describe the unavailable audio.
- evidence: read
- severity: low
- size: function
- cause: startup error handling covers resume only
- confidence: sure

## A step can still use the old tempo after the slider shows the new one
- where: apps/guide-stoat/src/steps/44-sound/pattern.ts:41 (`usePattern`)
- scenario: Drag Tempo during playback. A pointer-move update can commit and paint the new tempo before React runs passive effects. If the scheduler wakes between that commit and the effect, it books the next note with the old gate and calculates the following timestamp using the old interval, even though the step was unbooked when the new tempo appeared. The committed tempo should reach the player before the scheduler can book another step.
- evidence: read
- severity: low
- size: line
- cause: sequencer tempo synchronized in a passive effect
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
