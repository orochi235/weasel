# Findings: labkit.primitives

## `Split` treats a `false`/`undefined` sidebar as present, showing an empty pane and seam
- where: packages/labkit/src/primitives/Split.tsx:145 (Split, `hasSidebar = sidebar !== null`)
- scenario: `sidebar` is typed `ReactNode | null`, which admits `undefined` and `false`. The everyday JSX pattern `<Split sidebar={open && <Outline/>}>` passes `false` when closed (and an optional prop forwarded as `sidebar={props.side}` passes `undefined`). `false !== null`, so `hasSidebar` is true: the store shows the sidebar node, an empty pane of `defaultWidth` px plus a draggable seam takes space from the content, and the floors are computed as if a sidebar were there. Should be treated as "no sidebar", as `null` is.
- evidence: read
- severity: medium
- size: line
- cause: presence tested by `!== null` instead of `!= null && !== false` (or narrowing the prop type)
- confidence: sure

## `PersistedFloatingPanel` freezes `anchor` at mount, unlike the `FloatingPanel` it wraps
- where: packages/labkit/src/primitives/PersistedFloatingPanel.tsx:24 (PersistedFloatingPanel)
- scenario: `FloatingPanel`'s uncontrolled mode keeps `own` null until the first drag, so "the resting corner follows `anchor` until then" (packages/ui/src/components/FloatingPanel/FloatingPanel.tsx:38-41). This wrapper always passes `value`, built once by `usePersistedState`'s initializer from the first render's `anchor`; with no record yet (or no provider / no `persist`) `read()` returns that frozen local state. A caller that changes `anchor` (e.g. moving a panel to `'top-right'` when a layout toggles) sees an undragged panel stay in the old corner. Same component, same input, two answers depending on whether it is the persisted variant.
- evidence: read
- severity: low
- size: function
- cause: placement initialized from `anchor` eagerly instead of staying unset until the first drag
- confidence: sure

## `JobProgress`'s count for a total-less job changes width and shoves the Cancel button as it climbs
- where: packages/labkit/src/primitives/JobProgress.tsx:50-60 (JobProgress, count cell)
- scenario: the sizer that holds the count cell's width is rendered only when `determinate`. For an indeterminate running job the count goes 9 → 10 → 100 → 1000, and the failures/error spans and the Cancel button that follow it in the flex row move right each time a digit is added — the button the user is aiming for shifts under the pointer. The repo's rule for constantly-updating text is that it can't displace its neighbors; the determinate path honors it, the indeterminate path doesn't.
- evidence: read
- severity: low
- fix: packages/labkit/src/primitives/JobProgress.tsx, packages/labkit/src/primitives/JobProgress.less
- size: line
- cause: width held only when a total is known; no `min-width` fallback
- confidence: sure

## A finished total-less job reports itself to assistive tech as still indeterminate
- where: packages/labkit/src/primitives/JobProgress.tsx:34-38 (JobProgress, progressbar aria)
- scenario: a job that never sent a total and reaches `status: 'done'` draws a full bar (`fraction = 1`), but `aria-valuenow/min/max` are all omitted because `determinate` is false, so a screen reader announces a busy, indeterminate progressbar for a job that has ended. Should expose a completed value (e.g. valuenow=max=1 / 100) once the job is no longer running.
- evidence: read
- severity: low
- size: line
- cause: aria values keyed on `determinate` rather than on `sweeping`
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

<!-- done: 4 findings, files read: 10 -->
