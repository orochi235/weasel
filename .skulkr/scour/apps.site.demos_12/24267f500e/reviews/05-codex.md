## The score roll shows the wrong chord after a cue change
- where: apps/site/demos/ScoreDemo.tsx:119 (ScoreDemo)
- scenario: Switch cues after the opening bar. Playback chooses the chord using the overall bar and builds layers using the cue-relative bar. The roll passes the cue-relative bar as both, so it resets the displayed chord progression to bar zero while playback continues through the progression.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: cue-relative bar used for chord progression
- confidence: sure

## A second play press cannot cancel a pending audio start
- where: apps/site/demos/ScoreDemo.tsx:72 (toggle)
- scenario: Press play twice while AudioContext resume is pending. The button still displays play and both presses schedule a start. Once resume completes, the score plays even though the user has toggled twice.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: pending unlock is absent from playback state
- confidence: sure

## Score readouts switch before the corresponding audio bar starts
- where: apps/site/demos/ScoreDemo.tsx:81 (toggle)
- scenario: Change mood during playback shortly before a bar boundary. The pattern player books the next bar ahead of its playback time. The demo updates the roll and cue immediately from onBar, so the new cue can be visible while the old one is still playing despite the advertised synchronized change.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: audio booking time used as presentation time
- confidence: sure

## Tabbing through the side-scroller starts an unattended run
- where: apps/site/demos/SceneScrollerDemo.tsx:271 (SceneScrollerDemoInner)
- scenario: Tab from the toolbar through the canvas to collision boxes. The canvas focus event starts the simulation, and after focus leaves the canvas the simulation still advances while its movement keys are inactive. Keyboard navigation alone can therefore start the run and expose the player to enemies.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: any canvas focus starts simulation
- confidence: sure

## The side-scroller advertises a start action after the game ends
- where: apps/site/demos/SceneScrollerDemo.tsx:276 (SceneScrollerDemoInner)
- scenario: Reach the flagpole or lose the last life, then press pause and start. The button toggles its label but frameWorld cannot advance gameplay for either terminal outcome. After the ending the control should reflect that a new run requires restart.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: toolbar ignores terminal game state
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

<!-- done: 5 findings, files read: 12 -->
