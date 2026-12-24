## A zero-item job displays indeterminate progress after reporting its total
- where: packages/labkit/src/primitives/JobProgress.tsx:24 (JobProgress)
- scenario: A job reports a total of zero for an empty batch, as allowed by the event contract and generated in packages/labkit/src/job/useJob.pbt.test.tsx. While it is still running, the bar sweeps and omits the known total from the count and accessibility state. A reported empty batch should have a defined empty-batch display.
- evidence: read
- severity: low
- size: function
- cause: zero total conflated with missing total
- confidence: sure

## An unsaved floating panel key can inherit another key's position
- where: packages/labkit/src/primitives/PersistedFloatingPanel.tsx:26 (PersistedFloatingPanel)
- scenario: Under Persistence, mount with persist="a" and no saved position, drag once, then switch the same component to an unused persist="b". The first drag updates both the underlying FloatingPanel's own state and record a because the wrapper initially passes undefined. The new key reads null but the panel falls back to the old internal position, although b has never been dragged and should rest at its anchor.
- evidence: read
- severity: medium
- size: function
- cause: controlled placement falls back to stale local state
- confidence: sure

## Long job errors are hard-clipped without an ellipsis
- where: packages/labkit/src/primitives/JobProgress.less:43 (.lk-job__error)
- scenario: A worker returns a long error message in the trial chrome on a narrow screen. The icon and bare error string become flex items, with the string in an anonymous flex item. The parent clips the overflow, but its text-overflow declaration does not ellipsize the text inside that item, cutting off the message without the intended indicator.
- evidence: read
- severity: low
- fix: packages/labkit/src/primitives/JobProgress.tsx
- size: function
- cause: ellipsis applied to a flex container
- confidence: sure

## An empty sidebar list leaves a blank pane and resize seam
- where: packages/labkit/src/primitives/Split.tsx:73 (rendersSomething)
- scenario: A consumer passes sidebar={visiblePanels.map(renderPanel)}. When the last visible panel is removed, React renders nothing for the resulting empty array, but Split still reserves its sidebar width and shows its seam. The sidebar prop promises that content fills the strip when the sidebar renders nothing.
- evidence: read
- severity: medium
- size: function
- cause: empty child collections treated as visible
- confidence: sure

## A measured zero available width restores the normal pane floors
- where: packages/labkit/src/primitives/splitFloors.ts:39 (laidOut)
- scenario: A mounted Split is inside a collapsible container whose width animates down to zero. Observer callbacks turn a reported zero into null. If both widths are zero, splitFloors receives null and restores the default 140px and 160px floors. If the zone still overflows its parent, the positive zone measurement is used without a parent cap. Both paths lose the zero-width constraint and can leave panes overflowing the collapsed container.
- evidence: read
- severity: medium
- size: function
- cause: observed zero width conflated with unmeasured width
- confidence: sure

## Changing the strip's padding leaves a stale parent width cap
- where: packages/labkit/src/primitives/splitFloors.ts:75 (useZoneWidth)
- scenario: In a 250px-wide host, mount a strip with 100px of horizontal padding split across its sides, then remove the padding by changing className. The host's content box is unchanged, so its observer does not refresh the 150px cap. The zone observer sees 250px but allottedWidth still returns 150px, so a sidebar that should reach 90px beside the default 160px content floor keeps an effective minimum of zero.
- evidence: read
- severity: low
- size: function
- cause: parent cap depends on zone insets but updates only with parent resize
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

<!-- done: 6 findings, files read: 10 -->
