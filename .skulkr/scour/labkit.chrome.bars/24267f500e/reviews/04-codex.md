## Region renderers show custom contributions assigned to another region
- where: packages/labkit/src/chrome/regions/ToolbarRegion.tsx:51 (renderEntry)
- scenario: Give the exported ToolbarRegion a full trial contribution list containing a toolbar command and a sidebar custom renderer. The sidebar renderer runs and appears in the toolbar because the render branch precedes the region check. The same ordering affects StatusRegion, TitleBarRegion and ViewportRegion. A foreign contribution can also change grouping or end placement before the region check runs.
- evidence: read
- severity: medium
- fix: packages/labkit/src/chrome/regions/StatusRegion.tsx, packages/labkit/src/chrome/regions/TitleBarRegion.tsx, packages/labkit/src/chrome/regions/ViewportRegion.tsx
- size: function
- cause: region filtering happens after grouping and only applies to item contributions
- confidence: sure

## An icon-only toolbar menu gives sighted users no label on hover
- where: packages/labkit/src/chrome/regions/ToolbarRegion.tsx:29 (renderMenu)
- scenario: Declare a menu with an icon and a label and leave showLabel and shortcut unset. The trigger draws the icon and caret, but hovering or focusing shows no name. MenuButton's tooltip requires explicit content, a shortcut or a disabled reason, so the label only reaches assistive technology. An icon-only toolbar trigger should disclose its name like an icon-only command.
- evidence: read
- severity: low
- size: line
- cause: missing tooltip fallback for an icon-only menu
- confidence: sure

## Multiple end groups spread across the toolbar instead of clustering at its far edge
- where: packages/labkit/src/chrome/regions/ToolbarRegion.tsx:96 (ToolbarRegion)
- scenario: On a wide trial with a snapshot loader and a custom command in a separate end group, both groups receive end. Bar inserts a flex: 1 spacer before each one, so the first end group sits partway across the empty space. One spacer before the first end group would leave both groups together at the far edge, as StatusRegion does.
- evidence: read
- severity: low
- size: line
- cause: one flexible spacer per end group
- confidence: sure

## A null custom readout still takes up room in the status bar
- where: packages/labkit/src/chrome/regions/StatusRegion.tsx:38 (StatusRegion)
- scenario: A status renderer returns null while its data is loading, with a text readout on either side. StatusRegion creates a Bar.Readout and a divided bar cell for the null result, leaving an empty cell and extra separators. If the null contribution is the only end readout, it still adds a spacer. A renderer returning null should occupy no slot.
- evidence: read
- severity: low
- size: function
- cause: layout counts render callbacks before inspecting their output
- confidence: sure

## The chrome context incorrectly tells consumers that a 3D trial has no zoom
- where: packages/labkit/src/chrome/types.ts:200 (TrialChromeContext)
- scenario: A contribution uses ctx.zoom === null to distinguish 3D trials, following the public field comment. An Orbit trial with a registered camera returns a numeric home-distance ratio via orbitZoomView.zoomOf, so the contribution takes the 2D branch. The comment should describe availability of camera zoom.
- evidence: read
- severity: low
- size: line
- cause: the field comment predates orbit camera zoom
- confidence: sure

## The copy-settings command silently fails when clipboard access is unavailable
- where: packages/labkit/src/chrome/trialActions.tsx:86 (trialActions)
- scenario: Open a lab from an insecure origin or deny clipboard writes, then click Copy settings as JSON. copyText resolves false and the command discards that result. The clipboard retains its previous text and the user gets no indication the copy failed.
- evidence: read
- severity: low
- size: function
- cause: discarded clipboard write result
- confidence: sure

## Copied settings include values from unrelated schemas in the shared lab record
- where: packages/labkit/src/chrome/trialActions.tsx:28 (settingsJson)
- scenario: Give a lab two instruments drawn over different schemas, and store display.grid for the first and export.format for the second in the shared LabOver.values. Copy the first trial's settings. settingsConfig merges the entire shared record and settingsJson serializes it, so the copied trial settings include export.format even though its schema does not declare that setting.
- evidence: read
- severity: medium
- size: function
- cause: serialization uses the whole form backing record without projecting the active schema
- confidence: sure

## The zoom control still overflows a sufficiently narrow viewport well
- where: packages/labkit/src/chrome/regions/ViewportRegion.less:23 (.lk-viewport-controls__item)
- scenario: Narrow a trial's workspace with the docked sidebar until the available overlay width is less than the slider's 64px minimum plus the percentage field and their gap. The viewport wrapper shrinks, but the ZoomControl descendants keep their minimum sizes and overflow it. In a flush content well with overflow hidden, the slider can be clipped even after the cluster wraps.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ZoomControl/ZoomControl.module.css
- size: function
- cause: the wrapper can shrink but its compound control has a larger minimum width
- confidence: sure

## Contributions marked start can appear after unmarked contributions
- where: packages/labkit/src/chrome/types.ts:127 (ContributionBase.start)
- scenario: Declare A in group one, B in group two, and C in group one, marking A and B start. After merging, groupsOf buckets A with C and places the bucket first, producing A, C, B. This violates the public promise that B comes ahead of every unmarked contribution. The documented precedence needs to account for group layout and end placement.
- evidence: read
- severity: low
- size: line
- cause: the public contract describes merge order as final layout order
- confidence: sure

## Files read

packages/labkit/src/chrome/regions/StatusRegion.tsx
packages/labkit/src/chrome/regions/TitleBarRegion.tsx
packages/labkit/src/chrome/regions/ToolbarRegion.tsx
packages/labkit/src/chrome/regions/ViewportRegion.less
packages/labkit/src/chrome/regions/ViewportRegion.tsx
packages/labkit/src/chrome/regions/groupsOf.ts
packages/labkit/src/chrome/trialActions.tsx
packages/labkit/src/chrome/types.ts

<!-- done: 9 findings, files read: 8 -->
