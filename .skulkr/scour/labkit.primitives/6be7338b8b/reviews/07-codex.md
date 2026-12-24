## A reported total of zero makes a running job look indeterminate
- where: packages/labkit/src/primitives/JobProgress.tsx:24 (JobProgress)
- scenario: A batch reports the length of an empty input list, 0, before finishing its asynchronous cleanup → the UI sweeps and omits the known total from both the count and the progressbar, as if no total arrived.
- evidence: read
- severity: low
- fix: packages/labkit/src/primitives/JobProgress.tsx
- size: function
- cause: zero conflated with unknown total
- confidence: sure

## Long job errors are hard-clipped instead of ellipsized
- where: packages/labkit/src/primitives/JobProgress.less:46 (.lk-job__error)
- scenario: A job fails with a long message in a narrow status bar → the message is an anonymous flex item and the wrapper's text-overflow rule cannot ellipsize its text. The wrapper clips the line mid-message instead.
- evidence: read
- severity: low
- fix: packages/labkit/src/primitives/JobProgress.tsx, packages/labkit/src/primitives/JobProgress.less
- size: line
- cause: ellipsis applied to flex wrapper instead of text box
- confidence: sure

## A new persistence key can inherit a drag from the previous key
- where: packages/labkit/src/primitives/PersistedFloatingPanel.tsx:26 (PersistedFloatingPanel)
- scenario: Keep a panel mounted while switching from one trial or `persist` name to another. Drag it before the switch, and give the new trial or name no saved placement → the persisted state returns null, but passing undefined lets FloatingPanel fall back to the position it cached during the old drag. The new record should start at its anchor.
- evidence: read
- severity: medium
- fix: packages/labkit/src/primitives/PersistedFloatingPanel.tsx
- size: line
- cause: null placement switches the underlying panel back to its own state
- confidence: sure

## Empty sidebar lists leave a pane and separator on screen
- where: packages/labkit/src/primitives/Split.tsx:73 (rendersSomething)
- scenario: Pass `sidebar={visibleTools.map(renderTool)}` and filter away the last tool → React renders no sidebar children, but Split still reserves sidebar width and exposes a separator. The documented empty-sidebar case should give the content the entire strip.
- evidence: read
- severity: medium
- fix: packages/labkit/src/primitives/Split.tsx
- size: function
- cause: emptiness check only handles scalar React nodes
- confidence: sure

## A measured zero-width strip restores both positive pane floors
- where: packages/labkit/src/primitives/splitFloors.ts:39 (laidOut)
- scenario: Collapse a measured Split by animating its host width to zero → the observer turns a real zero into null. If the zone also measures zero, splitFloors restores the 140px and 160px defaults. If the zone expands to hold overflow, the unknown parent cap lets that overflowing width stand instead. Both panes should have zero available width.
- evidence: read
- severity: medium
- fix: packages/labkit/src/primitives/splitFloors.ts
- size: function
- cause: zero-width observations conflated with missing measurements
- confidence: sure

## The first split measurement subtracts the host border twice
- where: packages/labkit/src/primitives/splitFloors.ts:36 (contentWidth)
- scenario: Mount Split in a bordered host whose content box is 290px wide and whose borders are 5px per side → the initial room cap is 280px, reducing the sidebar floor by 10 extra pixels until ResizeObserver supplies the actual content box. The initial measurement should agree with the observer.
- evidence: read
- severity: low
- fix: packages/labkit/src/primitives/splitFloors.ts
- size: line
- cause: clientWidth already excludes borders
- confidence: sure

## Split keyboard focus disappears in forced colors
- where: packages/labkit/src/primitives/Split.less:23 (.windease-affordance-hit:focus-visible)
- scenario: Tab to a Split separator in Windows High Contrast mode → Split hides the outline and distinguishes focus only by the seam's background color. Forced colors can map both backgrounds to the same system color, leaving no visible focus indicator.
- evidence: read
- severity: medium
- fix: packages/labkit/src/primitives/Split.less
- size: line
- cause: keyboard indicator relies solely on authored backgrounds
- confidence: sure

## A determinate job with a blank exception message loses its failure indicator
- where: packages/labkit/src/primitives/JobProgress.tsx:79 (JobProgress)
- scenario: A job reports 100 items, processes 12, and throws `new Error()`, which useJob turns into status error with an empty message → the error icon and text are omitted. The progressbar exposes 12 of 100 with no failure status, leaving the change in fill color as the only failure cue. The terminal status should still be presented.
- evidence: read
- severity: medium
- fix: packages/labkit/src/primitives/JobProgress.tsx
- size: line
- cause: failure indicator gated on message truthiness
- confidence: sure

## Files read

packages/labkit/src/primitives/JobProgress.less
packages/labkit/src/primitives/JobProgress.stories.tsx
packages/labkit/src/primitives/JobProgress.tsx
packages/labkit/src/primitives/PersistedFloatingPanel.less
packages/labkit/src/primitives/PersistedFloatingPanel.stories.tsx
packages/labkit/src/primitives/PersistedFloatingPanel.tsx
packages/labkit/src/primitives/Split.less
packages/labkit/src/primitives/Split.tsx
packages/labkit/src/primitives/index.ts
packages/labkit/src/primitives/splitFloors.ts

<!-- done: 8 findings, files read: 10 -->
