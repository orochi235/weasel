## Floating settings can be wider than the screen
- where: packages/labkit/src/trial/Trial.less:185 (.lk-float-sidebar__body)
- scenario: Open floating trial settings in a mobile or split-screen viewport narrower than 300 CSS pixels → the dialog keeps a 300px inline size plus any applicable border, so positioning alone cannot fit it inside the visible area. The settings panel should shrink to the available width.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fixed panel width without a boundary-relative maximum
- confidence: sure

## Changing the selected trial carries over the previous trial's auto reports
- where: packages/labkit/src/trial/Trial.tsx:57 (Trial)
- scenario: A consumer renders the exported <Trial id={selectedId}> in a fixed slot and switches between two already-open trials of the same instrument with the same auto path and no custom mark storage → TrialRuntime keeps its identity and useAutoReports retains the first trial's report for the path, so the second trial's settings and annotation config can quote the first trial's value until a new report arrives. Each selected trial should seed its own runtime.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: runtime identity does not include trial id
- confidence: sure

## A long instrument identifier gets clipped in the missing-trial message
- where: packages/labkit/src/trial/Trial.less:114 (.lk-trial--unknown)
- scenario: Restore a layout after renaming an instrument whose stored name is a long unbroken identifier, then narrow its tile → the centered fallback message in MissingTrial cannot break the identifier, so the frame's overflow clipping hides part of the identifier needed to diagnose the missing instrument. The text should wrap within the tile.
- evidence: read
- severity: low
- fix:
- size: line
- cause: centered fallback text has no long-word wrapping
- confidence: sure

## Files read
packages/labkit/src/trial/FloatSidebar.tsx
packages/labkit/src/trial/LoupeDropper.tsx
packages/labkit/src/trial/MissingTrial.tsx
packages/labkit/src/trial/Trial.less
packages/labkit/src/trial/Trial.stories.tsx
packages/labkit/src/trial/Trial.tsx
packages/labkit/src/trial/TrialBody.tsx

<!-- done: 3 findings, files read: 7 -->
