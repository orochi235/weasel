## An explicit zero total starts the unknown-total sweep
- where: packages/labkit/src/primitives/JobProgress.tsx:24 (JobProgress)
- scenario: A job reports the length of an empty input list as total: 0 and awaits cleanup before returning → the bar sweeps and omits its numeric ARIA value as if the job had never reported a total. The zero-item total is known and should use a determinate completion representation with a valid ARIA range.
- evidence: read
- severity: low
- fix:
- size: function
- cause: zero total conflated with unknown total
- confidence: sure

## A known-total failure leaves the progressbar announcing only a percentage
- where: packages/labkit/src/primitives/JobProgress.tsx:32 (JobProgress)
- scenario: The Failed story supplies 12 of 120 and a worker crash → the progressbar itself exposes the same name and value as a running job at 10%, while an unknown-total failure exposes Failed. A user reading the progressbar should get the failed outcome in both cases, with the handled count preserved for known totals.
- evidence: read
- severity: low
- fix:
- size: function
- cause: terminal value text limited to unknown totals
- confidence: sure

## Switching persistence names can inherit the previous panel's position
- where: packages/labkit/src/primitives/PersistedFloatingPanel.tsx:26 (PersistedFloatingPanel)
- scenario: Mount with persist="first" and no stored position, then drag. Because value was undefined, FloatingPanel saves that drag internally as well as invoking the persisted setter. Rerender the same wrapper with persist="second" and no record → value becomes undefined and FloatingPanel falls back to the previous drag instead of starting at the current anchor for the new record. Deleting the active record can expose the same stale placement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing record switches the child to uncontrolled placement
- confidence: sure

## An empty sidebar array still squeezes the content and adds a seam
- where: packages/labkit/src/primitives/Split.tsx:73 (rendersSomething)
- scenario: Pass sidebar={items.map(renderItem)} as the list goes from populated to empty → the empty array passes the presence check, leaving a visible sidebar pane and resize affordance where the documented empty sidebar should make content fill the strip.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: presence check only handles scalar empty nodes
- confidence: sure

## The first width measurement subtracts the host border twice
- where: packages/labkit/src/primitives/splitFloors.ts:36 (contentWidth)
- scenario: Before ResizeObserver delivers, a host with a 300 px content box, no padding and 4 px borders gives clientWidth 300. The initial calculation supplies 292 px of room, dropping the default sidebar floor from 140 to 132 even though the content and sidebar floors both fit. The observer's 300 px contentRect corrects it after the initial measurement.
- evidence: read
- severity: low
- fix:
- size: line
- cause: clientWidth already excludes borders
- confidence: sure

## Zero available width removes the cap on an overflowing strip
- where: packages/labkit/src/primitives/splitFloors.ts:72 (useZoneWidth)
- scenario: Collapse a host horizontally to zero while keeping it mounted, or shrink a padded zone until its insets consume the host's entire content width. The parent observer turns the measured zero room into null. If the strip still overflows with a positive zone width, allottedWidth trusts that overflowing width and retains pane floors when the available width requires both to fall to zero.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: observed zero room conflated with missing measurement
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
