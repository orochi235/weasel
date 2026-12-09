## Region render callbacks appear in the wrong chrome slots
- where: packages/labkit/src/chrome/regions/StatusRegion.tsx:38 (StatusRegion)
- scenario: Pass a shared contribution array containing a viewport render callback to StatusRegion and ViewportRegion. The control mounts in both, even though the contribution names only the viewport. ToolbarRegion and TitleBarRegion likewise call render before checking the region. In a mixed array, an entry for a different region can also move visible entries to the far end by sharing their group and setting end. Only contributions for the requested region should render or affect its grouping.
- evidence: read
- severity: medium
- fix: packages/labkit/src/chrome/regions/ToolbarRegion.tsx, packages/labkit/src/chrome/regions/TitleBarRegion.tsx, packages/labkit/src/chrome/regions/ViewportRegion.tsx
- size: function
- cause: grouping and render dispatch precede region filtering
- confidence: sure

## Icon-only toolbar menus have no label tooltip without a shortcut
- where: packages/labkit/src/chrome/regions/ToolbarRegion.tsx:29 (renderMenu)
- scenario: Declare a toolbar menu with an icon and label, leaving showLabel and shortcut unset. The label disappears from the face and is supplied only as aria-label. MenuButton does not construct a tooltip from aria-label alone, so hovering the icon never reveals the label promised by showLabel's documentation.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing tooltip fallback for icon-only menus
- confidence: sure

## Viewport arrow navigation takes over buttons inside custom controls
- where: packages/labkit/src/chrome/regions/ViewportRegion.tsx:20 (ViewportRegion)
- scenario: Add a rendered viewport control with a segmented pair of buttons that manages its own tab order but has no weasel roving-root marker. The region's default selector collects both nested buttons alongside Zoom in and Zoom out, overwrites their tabIndex, and can move focus out of the pair on an arrow key. The custom control should retain its own focus behavior.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: roving navigation selects all descendant buttons
- confidence: sure

## A wrapped viewport control can still run out of the well
- where: packages/labkit/src/chrome/regions/ViewportRegion.less:22 (.lk-viewport-controls__item)
- scenario: Dock the sidebar until the content well is 110px wide. The built-in ZoomControl needs at least its 64px slider, a gap, and the fixed-size percentage field. The wrapper shrinks to the available cluster width and moves onto its own row, but the inner controls retain their minimum sizes and overflow that row. The controls should stay usable inside the well at narrow widths.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ZoomControl/ZoomControl.module.css
- size: function
- cause: shrinkable wrapper around a control with a fixed minimum width
- confidence: likely

## Copy settings resolves auto fields without the shared values the panel uses
- where: packages/labkit/src/chrome/trialActions.tsx:26 (settingsJson)
- scenario: Draw a config over a shared schema with a lab value of base = 12. Declare an auto field whose resolver returns twice base, falling back to 1 when base is absent, and leave the field without an instrument report. Settings passes the shared values into the resolver and shows 24. Copy settings resolves against the trial's raw config before adding the shared values, so the JSON includes base = 12 alongside an auto value of 2.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: shared values merged after auto resolution
- confidence: sure

## A start contribution can render after an unmarked contribution
- where: packages/labkit/src/chrome/types.ts:129 (ContributionBase.start)
- scenario: Declare toolbar entries A and B with start set and C without it. Give A and C the same group and leave B ungrouped. mergeContributions returns A, B, C, then groupsOf renders A, C, B. The start documentation promises B will precede C. The public contract needs to explain that regrouping can override start, or layout needs to preserve the promised priority.
- evidence: read
- severity: low
- fix:
- size: line
- cause: start documentation promises final order while only the merged list is partitioned
- confidence: sure

## Hidden custom readouts leave empty status cells and dividers
- where: packages/labkit/src/chrome/regions/StatusRegion.tsx:48 (StatusRegion)
- scenario: Put a conditional status readout between two text readouts and have its render callback return null until a measurement is available. StatusRegion still constructs a Bar.Readout for it, and the divided bar inserts two separators around the empty cell. Only the two visible readouts and their single separator should remain.
- evidence: read
- severity: low
- fix:
- size: function
- cause: readout wrapper emitted for an empty render result
- confidence: sure

## Copy settings exports unrelated lab preferences
- where: packages/labkit/src/chrome/trialActions.tsx:28 (settingsJson)
- scenario: Give the lab one shared values record with grid spacing and an unrelated editor preference. Draw a trial's config over a schema containing only grid spacing. settingsConfig merges the entire shared values record into the trial config, and settingsJson serializes it wholesale, so the copied trial settings include the unrelated preference. Export should include only trial config and applicable shared settings.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: serializing the panel's unfiltered shared values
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

<!-- done: 8 findings, files read: 8 -->
