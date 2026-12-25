## Refocusing the game cancels a manual pause
- where: apps/site/demos/SceneScrollerDemo.tsx:271 (SceneScrollerDemoInner)
- scenario: Start the game, click “click to pause”, then tab back to the canvas to return keyboard focus → the simulation resumes before the player activates Start. The explicit pause should survive a focus change.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: every canvas focus sets running
- confidence: sure

## After a cue change the piano roll can show a different chord from playback
- where: apps/site/demos/ScoreDemo.tsx:119 (ScoreDemo)
- scenario: Change cue while playing at a bar whose chord differs from the opening chord. The next displayed bar uses cue-local bar zero for chord selection, while the score uses the global bar for the chord and cue-local zero only for the layer buildup. The roll should show the notes the score booked.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cue-local index passed as the global index
- confidence: sure

## Score readout switches bars before the audio does
- where: apps/site/demos/ScoreDemo.tsx:81 (ScoreDemo)
- scenario: Change mood during playback and watch the next bar boundary. The scheduler can book that bar up to 100 ms before it sounds, and the callback immediately replaces the roll, cue and parameter readouts while the previous bar is still playing. The display should switch at the callback's supplied playback timestamp.
- evidence: read
- severity: low
- fix:
- size: function
- cause: booking timestamp ignored
- confidence: sure

## Play presses during audio startup cannot cancel playback
- where: apps/site/demos/ScoreDemo.tsx:73 (ScoreDemo)
- scenario: Press Play twice while the first audio unlock is still loading. Both presses see the score stopped and queue a start, so the second press cannot cancel the pending first press and playback starts once unlock resolves. The toggle should expose pending startup and let the next press cancel it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pending startup is absent from toggle state
- confidence: sure

## The scrolling grid cannot pan the canvas outside its container
- where: apps/site/demos/ScrollingGridDemo.tsx:43 (ScrollingGridDemo)
- scenario: Wheel over the margin beside the grid. The demo promises that the wheel pans the view outside the grid, but neither supplied preset enables the view feature, so the canvas never registers its wheel-pan action. Inside the grid, the independently registered container scroll still works.
- evidence: read
- severity: low
- fix:
- size: line
- cause: view preset omitted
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
