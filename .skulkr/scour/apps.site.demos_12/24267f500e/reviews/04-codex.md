## The score roll uses the wrong chord after a cue change
- where: apps/site/demos/ScoreDemo.tsx:119 (ScoreDemo)
- scenario: Play a cue for several bars, then switch to a cue with a different dominant mood. The roll restarts chord selection at bar zero because it passes cueBar as the second argument to scoreBar. The player keeps using the absolute bar to pick its chord and resets only the layer buildup, so the roll can display different notes from the booked bar.
- evidence: read
- severity: medium
- fix: apps/site/demos/ScoreDemo.tsx
- size: line
- cause: cue age used as absolute bar index
- confidence: sure

## The score display advances before the corresponding bar sounds
- where: apps/site/demos/ScoreDemo.tsx:81 (ScoreDemo)
- scenario: Change the mood during playback. The roll, cue, and parameter readouts switch as soon as the next bar is booked, up to a scheduler lookahead before its audio starts, even though the display says it tracks the bar in force. The onBar callback supplies the scheduled time, which the demo discards.
- evidence: read
- severity: low
- fix: apps/site/demos/ScoreDemo.tsx
- size: function
- cause: scheduled audio time discarded
- confidence: sure

## Returning focus to the game silently overrides an explicit pause
- where: apps/site/demos/SceneScrollerDemo.tsx:271 (SceneScrollerDemoInner)
- scenario: Start a run, pause it with the toolbar button, and tab or click back into the canvas. Focus immediately resumes simulation without activating the start control, so a player cannot keep the game paused with focus on its input surface.
- evidence: read
- severity: low
- fix: apps/site/demos/SceneScrollerDemo.tsx
- size: function
- cause: unconditional start on canvas focus
- confidence: sure

## Starting from the toolbar runs the game without giving it keyboard input
- where: apps/site/demos/SceneScrollerDemo.tsx:276 (SceneScrollerDemoInner)
- scenario: Activate click to start using the keyboard. The stage begins simulating while focus stays on the toolbar. Arrow keys and WASD cannot steer the player and Space can activate the toolbar button again. Starting via the toolbar should place focus on the game input surface.
- evidence: read
- severity: medium
- fix: apps/site/demos/SceneScrollerDemo.tsx
- size: function
- cause: start does not transfer focus to the input target
- confidence: sure

## The scrolling grid cannot wheel-pan outside its container
- where: apps/site/demos/ScrollingGridDemo.tsx:43 (ScrollingGridDemo)
- scenario: Wheel over the grid to reveal hidden tiles, then wheel over the blank margin beside it. The demo description promises view panning over that margin. Container scroll is independently registered but declines a point outside the group, and the canvas has no view preset to register the fallback wheel-pan action.
- evidence: read
- severity: low
- fix: apps/site/demos/ScrollingGridDemo.tsx
- size: line
- cause: missing view preset
- confidence: sure

## The property panel gives Windows and Linux users the wrong multiselect shortcut
- where: apps/site/demos/SelectionPanelDemo.tsx:42 (SelectionPanelDemo)
- scenario: Open the demo on Windows or Linux and follow its Cmd-click prompt to inspect shared properties. The selection hook defaults to Ctrl on those platforms, and a Meta-click passed through to the canvas does not extend the selection. The prompt should name the platform's actual modifier.
- evidence: read
- severity: low
- fix: apps/site/demos/SelectionPanelDemo.tsx
- size: line
- cause: hard-coded Apple modifier
- confidence: sure

## The selection convention control hides the supported Ctrl shortcut
- where: apps/site/demos/SelectDemo.tsx:18 (CONVENTIONS)
- scenario: Follow the list convention label on a PC keyboard. It advertises only Command for toggling despite the policy accepting Ctrl, leaving the control's keyboard guidance unusable on that keyboard. The label should include Ctrl.
- evidence: read
- severity: low
- fix: apps/site/demos/SelectDemo.tsx
- size: line
- cause: shortcut label omits a supported modifier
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

<!-- done: 7 findings, files read: 12 -->
