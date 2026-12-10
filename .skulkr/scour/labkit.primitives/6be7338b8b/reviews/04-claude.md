# Findings: labkit.primitives

## PersistedFloatingPanel ignores a changed `anchor` before the first drag, unlike the FloatingPanel it wraps
- where: packages/labkit/src/primitives/PersistedFloatingPanel.tsx:24 (PersistedFloatingPanel)
- scenario: mount `<PersistedFloatingPanel anchor="bottom-left">`, then re-render with `anchor="top-right"` before anyone drags it (with or without `persist`). The panel stays bottom-left. A bare `<FloatingPanel>` moves to the new corner (its `resting` placement is memoized on `anchor`, and the ui test "moves to a changed anchor before it has ever been dragged" pins that). The wrapper always passes `value`, seeded once from the first render's `anchor` through `usePersistedState`'s initializer, so FloatingPanel's anchor-following path never runs and the `anchor` prop it forwards is ignored.
- evidence: read (FloatingPanel.tsx:38-41, usePersistedState.ts:38)
- severity: low
- fix: packages/labkit/src/primitives/PersistedFloatingPanel.tsx
- size: function
- cause: placement seeded once from the initial anchor and always passed as `value`
- confidence: sure

## The count shows `/ total` when the job got past a revised-down total, disagreeing with the bar and aria range
- where: packages/labkit/src/primitives/JobProgress.tsx:52 (JobProgress)
- scenario: a job sends `total: 120`, gets through 130 items (or re-sends a lower `total` after more items are handled). `range` widens to 130, so the fill is full and `aria-valuemax` is 130. The visible count still renders `130 / 120`, and the sizer renders `130 / 120` too. The comment at line 23 says the range is widened "so the fill, the progressbar's value and the count's sizer agree", but the count itself shows a numerator past its denominator. It should show `/ ${range}` (in both the count and the sizer) so all four agree.
- evidence: read
- severity: low
- fix: packages/labkit/src/primitives/JobProgress.tsx
- size: line
- cause: count text uses `total` where `range` is the widened denominator
- confidence: sure

## Split measures its parent's whole content box as the strip's width, so floors are wrong when the strip shares its parent
- where: packages/labkit/src/primitives/splitFloors.ts:44 (useZoneWidth)
- scenario: place `<Split>` in a flex row beside another element (a toolbar, a rail), e.g. a 900px parent holding a 300px rail and the Split. `useZoneWidth` reads the parent's content box (900) and observes the parent, not the strip's own share (600). `splitFloors` then reports room for both floors when there is not: on a narrow window the sidebar floor is not relaxed, the content pane is squeezed under `contentMinWidth` or the zone overflows, which is the case the floors exist to prevent. The docstring assumes the strip fills its parent ("the content box of the element the strip fills"), but nothing in the `<Split>` contract requires it or says so in `SplitProps`. LabPanes' use happens to satisfy it.
- evidence: read
- severity: low
- fix: packages/labkit/src/primitives/splitFloors.ts, packages/labkit/src/primitives/Split.tsx
- size: function
- cause: measures the parent element rather than the space the strip is given
- confidence: likely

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

<!-- done: 3 findings, files read: 10 -->
