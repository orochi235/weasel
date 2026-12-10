## Split's floors come from the parent's whole content box, not the zone's, so a Split beside a sibling or with its own padding overflows instead of giving way
- where: packages/labkit/src/primitives/splitFloors.ts:47 (useZoneWidth / frameRef, watchResize on `parentElement`)
- scenario: `<div class="row" style="display:flex; width:500px"><nav style="width:200px"/><Split …/></div>` (the frame is `display: contents`, so the zone is a flex item beside the nav). `useZoneWidth` reports 500, the zone actually gets 300. `splitFloors(500, true, 140, 160)` keeps the sidebar floor at 140 and the content floor at 160, which together exceed 300, so the strip overflows its box rather than shrinking the sidebar's floor first as `minWidth`'s docs promise ("A strip too narrow for this and `contentMinWidth` lays the sidebar out below it"). The same thing happens with no sibling when the caller's `className` puts padding or a border on the zone (`lk-split windease-zone <className>` is that element): the parent's content box is wider than what the strip can lay panes out in, by that padding. What should happen: floors computed from the width the zone itself is given.
- evidence: read
- severity: medium
- fix: packages/labkit/src/primitives/splitFloors.ts, packages/labkit/src/primitives/Split.tsx
- size: function
- cause: measures parent as a stand-in for the zone's allotted width
- confidence: likely

## PersistedFloatingPanel ignores a change to `anchor` until something is dragged, where FloatingPanel follows it
- where: packages/labkit/src/primitives/PersistedFloatingPanel.tsx:24 (PersistedFloatingPanel)
- scenario: Render `<PersistedFloatingPanel anchor="top-right">` and later re-render it with `anchor="bottom-left"` before anyone has dragged it. `usePersistedState`'s initializer captured `{x:0, y:0, anchor:'top-right'}` at mount (both its `useState` fallback and its provider path, which reads `local` until a record is written), and `value` is always passed, so FloatingPanel's own `anchor` prop is ignored (`value ?? own ?? resting`). The panel stays top-right. A plain `<FloatingPanel anchor>` documents and does the opposite: "Corner it rests in before it has ever been dragged" and its `resting` is memoized on `anchor`. The two paths answer the same question two ways. What should happen: until a placement has been set by a drag, the resting corner follows the current `anchor`, for example by passing `value` only once a placement exists, or by keeping the unset state as `null`.
- evidence: read
- severity: low
- fix: packages/labkit/src/primitives/PersistedFloatingPanel.tsx
- size: function
- cause: anchor captured in lazy initial state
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

<!-- done: 2 findings, files read: 10 -->
