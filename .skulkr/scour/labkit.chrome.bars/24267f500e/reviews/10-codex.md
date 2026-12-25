## A hidden viewport contribution leaves an overlay over the canvas
- where: packages/labkit/src/chrome/regions/ViewportRegion.tsx:28 (ViewportRegion)
- scenario: An instrument declares a viewport render callback that returns null until a camera registers. The empty toolbar still draws its padded, bordered background over the canvas and intercepts pointer input in its footprint. The overlay should be absent until a control draws.
- evidence: read
- severity: medium
- fix: packages/labkit/src/chrome/regions/ViewportRegion.tsx
- size: function
- cause: toolbar presence is based on declarations instead of rendered controls
- confidence: sure

## A hidden toolbar contribution leaves an empty bar group
- where: packages/labkit/src/chrome/regions/ToolbarRegion.tsx:58 (renderEntry)
- scenario: A header render contribution returns null, as in LabCommands.test.tsx. It still emits a span and group. With an end contribution this also assigns the spacer to an empty group, and with only hidden contributions the region still emits an empty named toolbar. Only visible entries should occupy the bar.
- evidence: read
- severity: low
- fix: packages/labkit/src/chrome/regions/ToolbarRegion.tsx
- size: function
- cause: grouping and bar presence ignore empty render results
- confidence: sure

## Sidebar sections that opt out of tear-out are still published as tear-out candidates
- where: packages/labkit/src/chrome/regions/docked.ts:6 (canUndock)
- scenario: A sidebar section declares undockable: false because it needs to stay beside its trial. SidebarRegion hides its tear-out button, but TrialChrome still passes its id to usePublishPanels with the movable sections. Both paths should honor the section's opt-out.
- evidence: read
- severity: medium
- fix: packages/labkit/src/chrome/regions/docked.ts, packages/labkit/src/chrome/regions/SidebarRegion.tsx
- size: function
- cause: eligibility checks only the presence of a structured item
- confidence: sure

## Empty title-bar renders consume space beside the title
- where: packages/labkit/src/chrome/regions/TitleBarRegion.tsx:22 (renderEntry)
- scenario: A leading title-bar control returns null when its feature is unavailable. Its empty span still creates a lead flex item with a title-bar gap, shifting the title even though nothing was displayed. The lead container should disappear when none of its controls draws.
- evidence: read
- severity: low
- fix: packages/labkit/src/chrome/regions/TitleBarRegion.tsx
- size: function
- cause: empty render results are wrapped before deciding whether to draw the placement
- confidence: sure

## A boolean true render creates a blank status readout
- where: packages/labkit/src/chrome/regions/StatusRegion.tsx:51 (cellOf)
- scenario: A readout uses render: (ctx) => ctx.canUndo || 'Nothing to undo'. When undo becomes available, React displays nothing for true, yet the status region creates a blank cell and, if marked end, a spacer. Both boolean values should suppress the cell.
- evidence: read
- severity: low
- fix: packages/labkit/src/chrome/regions/StatusRegion.tsx
- size: line
- cause: only one boolean is recognized as empty
- confidence: sure

## An earlier clipboard attempt can overwrite the result of a later attempt
- where: packages/labkit/src/chrome/trialActions.tsx:69 (CopySettings)
- scenario: Click Copy settings twice while the first clipboard write is pending. If the retry succeeds and the first attempt subsequently reports failure, the button reads Copy failed even though the most recent copy took. The button should reflect the latest attempt.
- evidence: read
- severity: low
- fix: packages/labkit/src/chrome/trialActions.tsx
- size: function
- cause: asynchronous completions update the same state without tracking which attempt they belong to
- confidence: likely

## Files read

packages/labkit/src/chrome/regions/StatusRegion.tsx
packages/labkit/src/chrome/regions/TitleBarRegion.tsx
packages/labkit/src/chrome/regions/ToolbarRegion.tsx
packages/labkit/src/chrome/regions/ViewportRegion.less
packages/labkit/src/chrome/regions/ViewportRegion.tsx
packages/labkit/src/chrome/regions/docked.ts
packages/labkit/src/chrome/regions/groupsOf.ts
packages/labkit/src/chrome/trialActions.tsx
packages/labkit/src/chrome/types.ts
<!-- done: 6 findings, files read: 9 -->
