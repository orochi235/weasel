## JobProgress animates a known empty job as if its total were unknown
- where: packages/labkit/src/primitives/JobProgress.tsx:24 (JobProgress)
- scenario: An instrument reports a total from the length of an empty work list and then awaits cleanup. The bar sweeps without a denominator throughout the wait, even though zero is a reported total and null is the handle's sentinel for an unknown total.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: zero total treated as unknown
- confidence: sure

## A determinate job can fail without showing an error status
- where: packages/labkit/src/primitives/JobProgress.tsx:79 (JobProgress)
- scenario: The instrument reports a total of 120 and throws `new Error()` before delivering its first item. useJob stores the empty message and error status. The error label is omitted, the red fill has zero width, and the accessible progressbar only reports 0 of 120. The UI should show that the job failed even when the exception supplies no message.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: failure display gated on truthiness of the message
- confidence: sure

## Switching to an unused persistence name can retain the previous panel's placement
- where: packages/labkit/src/primitives/PersistedFloatingPanel.tsx:26 (PersistedFloatingPanel)
- scenario: Mount the panel outside a persistence provider, drag it, then enable persistence under a fresh name in the same mounted panel inside a provider (or mount inside a provider with persist initially omitted, then set it). The first drag also populated FloatingPanel's uncontrolled state. After switching, the wrapper can supply undefined for an empty record, which permits FloatingPanel to keep using that old uncontrolled placement instead of resting at the anchor for the new record. The same stale fallback can occur after a drag under an initially empty named record followed by a switch to another empty name.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: empty persisted state delegates to a second placement owner
- confidence: sure

## Empty arrays and empty strings leave a blank sidebar and resize seam
- where: packages/labkit/src/primitives/Split.tsx:72 (rendersSomething)
- scenario: A caller passes `sidebar={items.map(renderItem)}` and the list becomes empty. React renders no sidebar content, but the array still passes the presence check and Split keeps the sidebar's width and seam. The documented empty-sidebar behavior gives the whole strip to the content pane. An empty string also hits this branch.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: presence check misses empty React node values
- confidence: sure

## Split's focus reset hides focus on nested nonhorizontal affordances
- where: packages/labkit/src/primitives/Split.less:23
- scenario: A consumer embeds a windease vertical split in Split's content and tabs to the vertical resize handle. The outer Split removes its focus outline, while the replacement accent applies only to horizontal resize visuals. The nested handle should retain its own keyboard focus indication.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: unscoped descendant focus reset
- confidence: sure

## A visible strip that shrinks to zero loses its fitted floors
- where: packages/labkit/src/primitives/splitFloors.ts:39 (laidOut)
- scenario: Put Split in a flex slot whose sibling can take the entire available width. When the slot's content box reaches zero after having a positive width, the resize observer can report zero, but laidOut maps it to null. If the zone is still widened by pane overflow, allottedWidth uses that overflowing measurement instead of the parent's zero budget. Even when both reported widths reach zero, splitFloors restores the original positive floors instead of reducing them to zero.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: measured zero conflated with no measurement
- confidence: sure

## Changing the zone padding leaves a stale cap on the sidebar's minimum
- where: packages/labkit/src/primitives/splitFloors.ts:70 (useZoneWidth)
- scenario: Render Split inside a 240px parent with 80px of combined horizontal padding on the zone. After measurement the room cap is 160px. Toggle to a class with no padding without changing the parent's content-box size. The zone observer measures its new width but the parent observer never recomputes the cap, so the sidebar's reachable minimum can remain zero instead of 80px with the default floors.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: parent room depends on zone insets read only on parent resize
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
