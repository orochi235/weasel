## An empty rendered viewport contribution leaves a floating box
- where: packages/labkit/src/chrome/regions/ViewportRegion.tsx:27 (ViewportRegion)
- scenario: An instrument contributes a viewport control with render returning null until the control is available. With no other controls, the region still draws an empty padded, bordered toolbar over the content well. It should disappear until a control is available.
- evidence: read
- severity: low
- size: function
- cause: presence checked before rendering contributions
- confidence: sure

## A true status render consumes a readout cell without drawing content
- where: packages/labkit/src/chrome/regions/StatusRegion.tsx:51 (cellOf)
- scenario: An instrument uses a boolean config flag as the result of a status renderer, for example `flag || 'Paused'`. When true, React draws no content, but the divided bar still lays out a cell and may insert the end spacer for it. A renderer that draws nothing should leave no cell.
- evidence: read
- severity: low
- size: line
- cause: only one boolean result is treated as empty
- confidence: sure

## A toolbar region override can interpret a status readout as a command
- where: packages/labkit/src/chrome/regions/ToolbarRegion.tsx:65 (renderEntry)
- scenario: A consumer passes its typed trial contributions to the exported ToolbarRegion and sets region="status" while wiring a custom shell. The props accept the array and region string. A status item supplies no icon or onActivate, so the renderer builds an invalid button and its press attempts to call undefined. The region and item types should reject this combination.
- evidence: read
- severity: low
- fix: packages/labkit/src/chrome/types.ts, packages/labkit/src/chrome/regions/ToolbarRegion.tsx
- size: design
- cause: arbitrary region name is independent of item type
- confidence: sure

## Empty toolbar renderers still reserve groups and end spacing
- where: packages/labkit/src/chrome/regions/ToolbarRegion.tsx:105 (ToolbarRegion)
- scenario: A trial declares ordinary toolbar buttons and a conditional custom end command whose render returns null while unavailable. The empty command still produces a span and a group marked end, pushing empty chrome to the far end. When it is the only contribution it leaves a framed toolbar with no controls. Spacing and framing should be determined from the rendered entries.
- evidence: read
- severity: low
- size: function
- cause: groups and spacer selected before empty renders are removed
- confidence: sure

## A section pinned by a new configuration can reopen in its old workspace panel
- where: packages/labkit/src/chrome/regions/docked.ts:6 (canUndock, isDocked)
- scenario: Tear out Notes, save the lab, then reopen it after the instrument changes the same section to undockable: false because it now depends on being beside the trial. The saved id still makes isDocked exclude it from the sidebar and canUndock still publishes it to the workspace. The section should appear beside the trial under its current declaration.
- evidence: read
- severity: medium
- fix: packages/labkit/src/chrome/regions/docked.ts, packages/labkit/src/trial/TrialChrome.tsx
- size: function
- cause: placement checks ignore the current section's undock policy
- confidence: sure

## Copy settings omits unwritten shared values the trial reads at their defaults
- where: packages/labkit/src/chrome/trialActions.tsx:56 (settingsJson)
- scenario: Use the documented schema overlay with an alias such as view.grid and a default of true, and copy settings before anyone changes the lab preference. The aliased control and the instrument read true, but overValuesIn only projects stored entries, so the JSON lacks view.grid. Copy should include the effective shared value, as it does for an unresolved ordinary auto field.
- evidence: read
- severity: low
- size: function
- cause: shared settings projected from raw storage without applying defaults
- confidence: sure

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
