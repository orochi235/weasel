## The score roll advances before the corresponding bar is audible
- where: apps/site/demos/ScoreDemo.tsx:81 (ScoreDemo)
- scenario: Start playback and watch the bar counter or change the mood mid-bar. The roll, cue, and parameters switch as soon as the next bar is booked, up to the scheduler's lookahead before the audio actually changes. The display is supposed to show the bar in force.
- evidence: read
- severity: low
- fix: apps/site/demos/ScoreDemo.tsx
- size: function
- cause: the onBar handler discards the scheduled audio time
- confidence: sure

## Returning keyboard focus to the canvas cancels a pause
- where: apps/site/demos/SceneScrollerDemo.tsx:272 (SceneScrollerDemoInner)
- scenario: Start playing, click the pause button, then tab back to the canvas. The focus handler sets running to true, so keyboard navigation resumes the game without activating Start.
- evidence: read
- severity: medium
- fix: apps/site/demos/SceneScrollerDemo.tsx
- size: function
- cause: focus unconditionally starts the simulation
- confidence: sure

## The pause button leaves the ending animation running
- where: apps/site/demos/SceneScrollerDemo.tsx:276 (SceneScrollerDemoInner)
- scenario: Reach the flagpole and click pause during the slide. The toolbar switches to Start, but frameWorld continues to call stepEnding, advancing the slide and playing the landing cue. The toolbar should either control that presentation or stop offering pause once the run ends.
- evidence: read
- severity: low
- fix: apps/site/demos/SceneScrollerDemo.tsx
- size: function
- cause: toolbar state ignores the terminal game outcome
- confidence: sure

## A single swarm spawns pairs of walkers on identical trajectories
- where: apps/site/demos/SceneScrollerDemo.tsx:254 (swarm)
- scenario: Click Swarm over solid ground. Candidate 0 and candidate 20 have the same x and y, and createEnemies gives them the same velocity because both indices are even. The pattern repeats for each pair, so the extra walkers overlap and move together, giving the user fewer distinct walkers than were inserted.
- evidence: read
- severity: low
- fix: apps/site/demos/SceneScrollerDemo.tsx
- size: line
- cause: spawn positions repeat after twenty candidates
- confidence: sure

## The list convention omits its supported Control-click shortcut
- where: apps/site/demos/SelectDemo.tsx:18 (CONVENTIONS)
- scenario: Open the list selection demo on Windows or Linux. The control advertises Command as the toggle modifier, although the list policy also accepts Control, leaving the platform's usable shortcut undiscoverable through the demo's label.
- evidence: read
- severity: low
- fix: apps/site/demos/SelectDemo.tsx
- size: line
- cause: the label describes only one of the policy's toggle modifiers
- confidence: sure

## The selection panel advertises the wrong modifier on Windows and Linux
- where: apps/site/demos/SelectionPanelDemo.tsx:42 (SelectionPanelDemo)
- scenario: Follow the empty panel's Cmd-click instruction on a non-Apple platform. The default selection policy uses Control there, so the advertised modifier does not extend the selection.
- evidence: read
- severity: low
- fix: apps/site/demos/SelectionPanelDemo.tsx
- size: line
- cause: the hint hard-codes the Apple modifier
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
