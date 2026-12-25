## A conditional viewport contribution leaves a visible empty overlay
- where: packages/labkit/src/chrome/regions/ViewportRegion.tsx:38 (ViewportRegion)
- scenario: An instrument supplies a viewport render callback that returns null until its view is ready, with no other viewport controls. The region still draws the padded, bordered overlay with an empty flex item and announces a View toolbar. It should draw no overlay until there is a control.
- evidence: read
- severity: low
- fix: packages/labkit/src/chrome/regions/ViewportRegion.tsx
- size: function
- cause: presence checked before rendering contributions
- confidence: sure

## A hidden title-bar contribution still consumes drag space
- where: packages/labkit/src/chrome/regions/TitleBarRegion.tsx:22 (renderEntry)
- scenario: A conditional lead render contribution returns null while a neighboring lead command still draws. The empty span is still a flex item, so it adds a gap in the lead controls. The enclosing span also stops title-bar presses on that space. A hidden contribution should occupy no cell.
- evidence: read
- severity: low
- fix: packages/labkit/src/chrome/regions/TitleBarRegion.tsx
- size: function
- cause: unconditional render wrapper
- confidence: sure

## A hidden toolbar contribution still creates a group
- where: packages/labkit/src/chrome/regions/ToolbarRegion.tsx:105 (ToolbarRegion)
- scenario: A toolbar has normal commands and an end contribution whose render callback returns null while its command is unavailable. The empty item still produces a group and triggers far-end spacing. If the hidden contribution is the only one, the toolbar itself still mounts. Only visible entries should contribute cells and groups.
- evidence: read
- severity: low
- fix: packages/labkit/src/chrome/regions/ToolbarRegion.tsx
- size: function
- cause: grouping before evaluating render callbacks
- confidence: sure

## Copied settings omit inherited values still at their defaults
- where: packages/labkit/src/chrome/trialActions.tsx:56 (settingsJson)
- scenario: Use the grid alias from trialActions.test.ts with a fresh lab whose over store is empty. Settings shows Grid enabled from the inherited schema's true default, but Copy settings emits an empty object. Changing Grid to false makes the key appear. The copy should include the effective value in both cases.
- evidence: read
- severity: medium
- fix: packages/labkit/src/chrome/trialActions.tsx
- size: function
- cause: copying stored over values without applying schema defaults
- confidence: sure

## A boolean true status render leaves an empty readout
- where: packages/labkit/src/chrome/regions/StatusRegion.tsx:51 (cellOf)
- scenario: A status contribution uses a boolean guard such as `render: c => c.zoom === null || <ZoomReadout />`. In a trial without a camera, React draws no body for true, but the bar still draws the empty readout cell, including any divider it adds beside other readouts. Both boolean results should be treated as empty.
- evidence: read
- severity: low
- fix: packages/labkit/src/chrome/regions/StatusRegion.tsx
- size: line
- cause: filtering only one boolean value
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

<!-- done: 5 findings, files read: 9 -->
