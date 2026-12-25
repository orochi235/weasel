## The floating settings dialog is clipped on narrow screens
- where: packages/labkit/src/trial/Trial.less:185 (.lk-float-sidebar__body)
- scenario: Open the settings of a lab with `sidebar="float"` in a 280 px-wide mobile viewport or iframe. The dialog itself is fixed at 300 px before borders. The popover can shift the panel but cannot make the fixed-width body fit, so part of the settings is outside the viewport and can be cut off.
- evidence: read
- severity: medium
- size: line
- cause: fixed inline size without a viewport cap
- confidence: sure

## The titlebar actions lose trailing alignment in RTL
- where: packages/labkit/src/trial/Trial.less:153 (.lk-trial__titlebar-actions)
- scenario: Display a trial with a short title and ordinary titlebar buttons under `dir="rtl"`. The flex row runs right to left, but the auto margin is on the physical left, so the spare space lands beyond the actions and they sit next to the title instead of at the trailing left edge.
- evidence: read
- severity: low
- size: line
- cause: physical auto margin on a direction-sensitive flex row
- confidence: sure

## Switching the id of a mounted Trial can save its previous trial’s marks to the new record
- where: packages/labkit/src/trial/Trial.tsx:57 (Trial)
- scenario: Use the exported `Trial` as a detail view with `<Trial id={selectedId} />`. Draw a record-backed annotation on A, then select B before the 250 ms save debounce. With both records still holding no saved annotations and both instruments using the same annotation capability, the unkeyed runtime retains A’s mark store and pending save. The pending flush reads the latest writer, which now targets B, and persists A’s mark there.
- evidence: read
- severity: medium
- size: line
- cause: runtime identity is independent of the selected trial id
- confidence: sure

## A trial with a missing instrument cannot become the focused trial by clicking it
- where: packages/labkit/src/trial/MissingTrial.tsx:21 (MissingTrial)
- scenario: Open a saved workspace with a valid first trial and a second trial whose instrument was renamed. Click the second trial’s placeholder. The lab’s focus picker looks for `data-trial-id` and the placeholder supplies none, so the first trial stays current even though the click landed in the second trial.
- evidence: read
- severity: low
- size: line
- cause: placeholder omits the trial ownership marker
- confidence: sure

## Files read

packages/labkit/src/trial/FloatSidebar.tsx
packages/labkit/src/trial/LoupeDropper.tsx
packages/labkit/src/trial/MissingTrial.tsx
packages/labkit/src/trial/Trial.less
packages/labkit/src/trial/Trial.stories.tsx
packages/labkit/src/trial/Trial.tsx
packages/labkit/src/trial/TrialBody.tsx
<!-- done: 4 findings, files read: 7 -->
