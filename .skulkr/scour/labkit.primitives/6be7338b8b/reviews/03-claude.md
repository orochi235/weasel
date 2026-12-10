## JobProgress's count has no width sizer while indeterminate, so the failures, error and Cancel button shift as the count gains a digit
- where: packages/labkit/src/primitives/JobProgress.tsx:56 (JobProgress)
- scenario: a running job that never reports a total (the `Indeterminate` story) counts 9 → 10 → 100. The sizer span is rendered only when `determinate`, so `.lk-job__count` grows a digit wide at each step and every sibling after it — the "N failed" span, the error and the Cancel button — moves right under the pointer. Should hold its width as the determinate path does, or the count should sit last / in a fixed-width cell (repo rule on constantly-updating variable-length text).
- evidence: read
- severity: medium
- fix: packages/labkit/src/primitives/JobProgress.tsx, packages/labkit/src/primitives/JobProgress.less
- size: line
- cause: sizer only for determinate jobs
- confidence: sure

## PersistedFloatingPanel freezes `anchor` at mount, so a later `anchor` never moves an undragged panel
- where: packages/labkit/src/primitives/PersistedFloatingPanel.tsx:24 (PersistedFloatingPanel)
- scenario: render `<PersistedFloatingPanel anchor="bottom-left">`, then rerender with `anchor="top-right"` before anyone drags it. `usePersistedState`'s initializer ran once, so `place.anchor` stays `'bottom-left'` and the panel stays put (both with no provider / no `persist`, and under a provider with no record yet, where `read` returns that same `local`). Plain `FloatingPanel` keeps its own placement null until the first drag precisely so the resting corner follows `anchor`; the wrapper always passes `value`, so it answers the same question the other way.
- evidence: read
- severity: low
- fix: packages/labkit/src/primitives/PersistedFloatingPanel.tsx
- size: function
- cause: initial placement captured once and always passed as controlled `value`
- confidence: sure

## Split's zone width is the whole parent's content box, not the strip's share of it
- where: packages/labkit/src/primitives/splitFloors.ts:47 (useZoneWidth)
- scenario: a `<Split>` placed in a flex row beside another child (a toolbar rail, a second pane) gets `zoneWidth` = the parent's full width. `splitFloors` then believes there is room for `minWidth + contentMinWidth` when the strip's actual box is narrower, so it never lowers the floors and the content pane overflows the strip instead of the sidebar giving way as `minWidth`'s doc promises. Measuring through the boxless wrapper's parent is correct only when the strip is the parent's sole in-flow child.
- evidence: read
- severity: low
- size: function
- cause: measures parentElement, assumes strip fills it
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
