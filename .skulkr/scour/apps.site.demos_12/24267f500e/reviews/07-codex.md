## Refocusing the platformer cancels an explicit pause
- where: apps/site/demos/SceneScrollerDemo.tsx:271 (SceneScrollerDemoInner)
- scenario: Click the pause button and then Tab back to the canvas to keep keyboard focus there. The focus handler starts the simulation immediately, overriding the pause without a start command.
- evidence: read
- severity: medium
- size: function
- cause: canvas focus unconditionally starts play
- confidence: sure

## The platformer's frame-time readout hides stalls beyond 100 ms
- where: apps/site/demos/SceneScrollerDemo.tsx:142 (SceneScrollerDemoInner)
- scenario: When the load test takes 180 ms between animator ticks, the frame readout shows 100.0 ms. The simulation can cap its timestep while the readout reports the actual interval.
- evidence: read
- severity: low
- size: line
- cause: diagnostic records the capped simulation timestep
- confidence: sure

## The platformer advertises a movement key it never handles
- where: apps/site/demos/SceneScrollerDemo.tsx:328 (SceneScrollerDemoInner)
- scenario: With the canvas focused, try S from the advertised WASD controls. The input helper only maps A/D to horizontal motion and W to jump, so S does nothing.
- evidence: read
- severity: low
- size: line
- cause: hint overstates the implemented controls
- confidence: sure

## The score roll draws the wrong chord after a cue change
- where: apps/site/demos/ScoreDemo.tsx:119 (ScoreDemo)
- scenario: Change cue during playback after the first bar. The roll restarts the chord progression at cue bar 0, while createScore uses the absolute bar for the chord and cue bar 0 only for layer buildup. When those chord positions differ, the roll shows pitches different from the ones scheduled.
- evidence: read
- severity: medium
- size: line
- cause: cue-relative bar passed as the chord progression index
- confidence: sure

## The score roll advances before the bar it depicts can be heard
- where: apps/site/demos/ScoreDemo.tsx:81 (ScoreDemo)
- scenario: Change a mood slider during playback. When the scheduler books the first step of the next bar in its lookahead window, the cue, parameter readings and roll update even though the old bar is still sounding. The demo promises that those readings follow the sounding bar.
- evidence: read
- severity: low
- size: function
- cause: booking callback ignores the scheduled playback time
- confidence: sure

## The platformer offers a start control after the game can no longer start
- where: apps/site/demos/SceneScrollerDemo.tsx:276 (SceneScrollerDemoInner)
- scenario: Finish the level or lose the last life, then click the play/pause button twice. It changes from “click to pause” to “click to start” and back, but frameWorld always runs the ending branch for that outcome and cannot resume gameplay. The control should reflect that the run has ended and expose restart as the applicable action.
- evidence: read
- severity: low
- size: function
- cause: play/pause control reflects the running flag alone
- confidence: sure

## Files read

apps/site/demos/SceneDemo.tsx
apps/site/demos/SceneLabDemo.tsx
apps/site/demos/SceneScrollerDemo.module.css
apps/site/demos/SceneScrollerDemo.tsx
apps/site/demos/ScopedGridDemo.tsx
apps/site/demos/ScoreDemo.module.css
apps/site/demos/ScoreDemo.tsx
apps/site/demos/ScrollingGridDemo.tsx
apps/site/demos/SegmentTypeLabDemo.tsx
apps/site/demos/SelectDemo.module.css
apps/site/demos/SelectDemo.tsx
apps/site/demos/SelectionPanelDemo.tsx

<!-- done: 6 findings, files read: 12 -->
