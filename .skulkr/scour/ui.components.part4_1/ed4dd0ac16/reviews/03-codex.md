## The drop ignores the pointer's release position
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:184 (useFloatingPlacement)
- scenario: Press at x=100, receive a move at x=140, then receive pointerup at x=180 without another move. The callback commits the x=140 drop, possibly snapping to the wrong corner. If pointerup is the first event past the threshold, startThresholdDrag activates on that event and calls onEnd without onMove, so the panel reports no drop at all. A real release should contribute its coordinates, while missed-release recovery should keep the last pressed move.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: onEnd only uses the last pointermove
- confidence: sure

## Panel placement misses changes to its border-box footprint
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:128 (useFloatingPlacement)
- scenario: A bottom-right panel with a fixed content width gains extra padding or border via its class or theme. The content box stays the same, so the default content-box observer does not notify the hook. The panel retains its old left/top and loses its intended corner inset.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: content-box observation drives border-box placement
- confidence: sure

## Vertical writing modes swap the panel's measured width and height
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:53 (borderBoxOf)
- scenario: A 100px-wide, 200px-tall box inherits writing-mode: vertical-rl. Initial offsetWidth/offsetHeight give the physical dimensions, then the observer overwrites them with 200x100. A bottom-right panel moves too far left and extends past the bottom.
- evidence: read
- severity: low
- fix:
- size: function
- cause: logical resize dimensions treated as physical dimensions
- confidence: sure

## A replacement panel can be placed using the previous element's measurements
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:113 (useFloatingPlacement)
- scenario: A hook host closes its measured panel, then opens a replacement whose offsetWidth is initially zero. The hook retains the old panel dimensions across both commits and reports a rect and placed=true before measuring the new panel. Placement should be withheld until the current boxes are measured.
- evidence: read
- severity: low
- fix:
- size: function
- cause: measurements survive a change of observed elements
- confidence: sure

## Container padding changes leave the snap bounds stale
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:128 (useFloatingPlacement)
- scenario: A positioned content-box container keeps its CSS width and height while a density change increases its padding. Its absolute positioning area grows, but the observer watches the unchanged content box, so the panel keeps snapping to the old edges until another resize.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: padding-box geometry updated only on content-box notifications
- confidence: sure

## Moving an auto-width panel to the right can shrink its contents
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:195 (useFloatingPlacement)
- scenario: Drag a panel containing wrappable text quickly toward the right edge. Its absolute left moves right while its width and right remain auto. CSS shrink-to-fit can narrow the panel as the remaining space drops below its preferred width. The resize observer then feeds that narrower footprint back into the corner layout, so the panel can stay narrower after the drop. Moving a panel should preserve its width when the container and contents stay the same.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/FloatingPanel/FloatingPanel.module.css
- size: function
- cause: absolute position participates in auto-width sizing
- confidence: likely

## Removing the panel before drag activation leaves the old press active
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:154 (useFloatingPlacement)
- scenario: Press an open panel, then hide it through the host while the pointer is still down, leaving the hook mounted. Before threshold there is no requested capture to lose. A later mouse move can activate the old press through the document listener, and pointerup can commit a placement for a panel that has already been removed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: drag teardown follows hook unmount rather than the panel element
- confidence: sure

## The font picker hides substitution when a family exists but the requested face does not
- where: packages/ui/src/components/FontOptions/fontOptions.ts:55 (fontFamilyOptions)
- scenario: Register only a normal outline face for a family, choose italic text in that family, and use a loaded default atlas family under substitute policy. The resolver substitutes the default because it requires an exact outline variant, but the picker shows the selected family bare because its normal variant put the family in the available list. The selected label should identify the substitute for the actual requested variant.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: family membership bypasses variant resolution for the current value
- confidence: sure

## The color token table pushes swatches outside narrow story panels
- where: packages/ui/src/components/Foundations/Foundations.module.css:225 (.colorsRow)
- scenario: Open the color tokens story in a narrow preview with 320px of content width. The fixed 220px token column, 24px of gaps and 24px of padding leave about 52px for two swatch cells. Their nonshrinking chips alone exceed that budget before the hex values are counted. The day swatch overflows the table instead of the samples reflowing or scrolling within it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed token track plus swatch min-content widths
- confidence: sure

## Files read

packages/ui/src/components/FloatingPanel/FloatingPanel.tsx
packages/ui/src/components/FloatingPanel/dragPlacement.ts
packages/ui/src/components/FloatingPanel/index.ts
packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts
packages/ui/src/components/FontOptions/fontOptions.ts
packages/ui/src/components/FontOptions/index.ts
packages/ui/src/components/Foundations/Foundations.module.css

<!-- done: 9 findings, files read: 7 -->
