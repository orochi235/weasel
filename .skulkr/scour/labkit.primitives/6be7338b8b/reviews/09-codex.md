## A reported zero-item total displays as unknown progress
- where: packages/labkit/src/primitives/JobProgress.tsx:24 (JobProgress)
- scenario: A job enumerates an empty input, reports a total of 0, and waits for its worker to finish. The bar sweeps and the count omits the total as though enumeration had never happened. The UI should represent the known empty workload without dividing by zero.
- evidence: read
- severity: low
- fix:
- size: function
- cause: Zero is conflated with an absent total
- confidence: sure

## Long errors are clipped without the configured ellipsis
- where: packages/labkit/src/primitives/JobProgress.less:41 (.lk-job__error)
- scenario: In a narrow status row, a long worker error becomes an anonymous flex item beside its icon. The parent clips the text, but its text-overflow rule does not apply to the anonymous item's line, so the message is cut off without an ellipsis.
- evidence: read
- severity: low
- fix: packages/labkit/src/primitives/JobProgress.tsx
- size: line
- cause: Ellipsis applied to the flex container instead of the text box
- confidence: sure

## An absent stored placement can expose a previous panel's drag
- where: packages/labkit/src/primitives/PersistedFloatingPanel.tsx:26 (PersistedFloatingPanel)
- scenario: Mount with an unused persistence name, drag the panel, then switch the mounted panel to another unused persistence name. The new record resolves to null, but passing undefined as value exposes FloatingPanel's internal placement, which it saved during the first drag. The empty record should start at the current anchor.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: Uncontrolled fallback retains placement independently of the persistence record
- confidence: sure

## Empty sidebar collections still take up a pane
- where: packages/labkit/src/primitives/Split.tsx:73 (rendersSomething)
- scenario: A caller passes sidebar={selectedItems.map(renderItem)} after clearing the selection. The empty array renders no children, but Split continues showing the sidebar and separator and reserves the sidebar width. The documented empty-sidebar behavior should give that space to content.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Presence check only recognizes nullish values and booleans
- confidence: sure

## Collapsing a measured host to zero discards its width cap
- where: packages/labkit/src/primitives/splitFloors.ts:72 (useZoneWidth)
- scenario: A grid track containing Split collapses to width zero while remaining mounted. Its ResizeObserver reports zero, which laidOut converts to null. The floor calculation then falls back to the overflowing zone's width or to the configured floors, so panes keep their minimum widths instead of yielding all the way to zero as the Split contract requires.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Observed zero is treated as an unavailable measurement
- confidence: sure

## Initial content-box measurement subtracts borders twice
- where: packages/labkit/src/primitives/splitFloors.ts:36 (contentWidth)
- scenario: On attachment a bordered host with a 250px content box, no padding, and 8px borders reports clientWidth 250. The helper reports 234, so the first floor calculation underestimates the room by 16px. The observer path uses the actual 250px content box, producing different initial and observed sizing for the same layout.
- evidence: read
- severity: low
- fix:
- size: line
- cause: clientWidth already excludes borders
- confidence: sure

## Split removes the focus outline from unrelated resize affordances
- where: packages/labkit/src/primitives/Split.less:23 (.windease-affordance-hit:focus-visible)
- scenario: Put a windease container with a vertical resize seam inside Split's content pane and tab to its seam. Split removes its outline through the descendant selector, but the replacement accent style applies only to resize-x. The nested seam should keep its own keyboard focus indicator.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Focus reset applies to all descendant affordances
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

<!-- done: 7 findings, files read: 10 -->
