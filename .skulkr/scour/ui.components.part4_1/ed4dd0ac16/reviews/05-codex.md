## A drag that crosses its threshold on release is discarded
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:184 (useFloatingPlacement)
- scenario: Press the panel, then release 30 pixels away before any pointermove is delivered → startThresholdDrag activates from the pointerup and calls onEnd, but moved is false, so the panel stays put and no change is reported. The release should complete the drag at the release point.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release handler requires a prior move
- confidence: sure

## The drop ignores travel after the last pointermove
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:184 (useFloatingPlacement)
- scenario: Move past the threshold, then release just inside a corner's snap range when the last delivered move was just outside it → the release commits the last move's unsnapped placement. A real pointerup should be evaluated at its own coordinates.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release coordinates are discarded
- confidence: sure

## Border-box changes can leave a snapped panel overflowing its corner
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:128 (useFloatingPlacement)
- scenario: Snap a content-sized panel to the right, then increase its horizontal padding while its content box stays the same → the observer watches the content box and never reports the changed border box, so the panel keeps its old left coordinate and loses its right inset. Its position should track the new outer width.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: panel observer watches the wrong box
- confidence: sure

## Vertical writing mode swaps the panel dimensions after measurement
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:51 (borderBoxOf)
- scenario: Place a 60-pixel-wide, 120-pixel-tall vertical-rl panel in the bottom-right corner → the synchronous measurement is correct, then the observer stores width 120 and height 60 because it treats logical inline and block dimensions as physical width and height. The panel shifts left and extends below its expected bottom edge.
- evidence: read
- severity: low
- fix:
- size: function
- cause: logical dimensions used as physical dimensions
- confidence: sure

## A replaced panel can inherit the old panel's measurements
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:113 (useFloatingPlacement)
- scenario: Keep a hook mounted while replacing its measured panel with a different element that starts display:none → the new node measures zero and the hook retains the old node's size and placed result until an observer report. If it starts hidden the observer may not deliver an initial zero-size entry. The new pair should be unplaced until it has its own measurements.
- evidence: read
- severity: low
- fix:
- size: function
- cause: measurement state survives element replacement
- confidence: sure

## Drag distance is wrong in a scaled container
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:180 (useFloatingPlacement)
- scenario: Render a panel in a container with transform:scale(2) and drag a free placement 40 screen pixels away from edges → the reducer adds 40 local pixels, so the panel moves 80 screen pixels. It should follow the pointer by 40 screen pixels.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: viewport deltas applied as local CSS offsets
- confidence: sure

## A padding-only change leaves the panel anchored to the old container size
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:128 (useFloatingPlacement)
- scenario: Give the container a fixed content width and change its right padding from 0 to 24 pixels at runtime → its absolute-positioning area grows by 24 pixels, but no content-box observer entry is delivered and a right-snapped panel stays 24 pixels short of its intended position. The panel should keep its configured inset from the new edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: container padding-box calculation only reacts to content-box changes
- confidence: sure

## A shadow child cannot opt out of dragging
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:67 (isInteractive)
- scenario: Put a custom scrubber that uses data-no-drag on an element inside its open shadow root inside the panel → the native press path includes the opted-out child, but React's target is retargeted to the shadow host. Dragging the scrubber can capture its pointer and move the panel. The opt-out should be recognized inside the open shadow root.
- evidence: read
- severity: low
- fix:
- size: function
- cause: opt-out checks the retargeted DOM target
- confidence: sure

## A portaled child can start a drag outside the panel
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:156 (useFloatingPlacement)
- scenario: A panel child portals a popup to document.body, and the user drags a blank part of the popup → React bubbles pointerdown through the logical parent, the target matches neither control nor opt-out, and the panel starts dragging. Only a press physically inside the panel should start one.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: press handling assumes React ancestry implies DOM containment
- confidence: sure

## An outline family's unavailable variant is labeled as if it paints
- where: packages/ui/src/components/FontOptions/fontOptions.ts:56 (fontFamilyOptions)
- scenario: Register only a normal 400 outline for a family, then inspect text requesting that family's italic 400 variant under the substitute policy with a loaded default face → the picker shows the family name bare because some variant is available, while resolveFontVariant paints the default family. The selected option should identify the substitute for the requested variant.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: family-wide availability skips variant resolution
- confidence: sure

## Mounted font pickers miss newly auto-enrolled canvas families
- where: packages/ui/src/components/FontOptions/fontOptions.ts:99 (useFaceGeneration)
- scenario: Mount a family picker, then render text with a previously unknown family under the canvas policy → the resolver auto-enrolls the family and listCanvasFonts now includes it, but autoEnrollCanvasFont leaves faceGeneration unchanged. A mounted picker stays stale until an unrelated rerender. It should update when the family becomes available.
- evidence: read
- severity: medium
- fix: packages/font/src/dynamic/dynamicAtlas.ts
- size: function
- cause: catalog mutation has no subscription signal
- confidence: sure

## Mounted pickers can miss eager atlas registrations while they load
- where: packages/ui/src/components/FontOptions/fontOptions.ts:99 (useFaceGeneration)
- scenario: Mount a weight picker for a family with only weight 400, then eagerly register weight 700 with a slow fetch → listFontWeights includes the in-flight key immediately, but the picker keeps offering only 400 until the fetch settles or another render occurs. The mounted picker should follow the same registry snapshot as the synchronous option builder.
- evidence: read
- severity: low
- fix: packages/font/src/registerFont.ts
- size: function
- cause: eager registration updates the catalog before advancing the snapshot
- confidence: sure

## Narrow Colors tables let swatches spill out of their row backgrounds
- where: packages/ui/src/components/Foundations/Foundations.module.css:225 (.colorsRow)
- scenario: Open Foundations Colors in a 320-pixel-wide iframe → the fixed 220-pixel token track plus 24 pixels of horizontal gaps and 24 pixels of padding leave at most 52 pixels for both swatches. The two 28-pixel chips already require 56 pixels before their gaps and hex labels, so the swatches overflow the table background and require viewport scrolling. The table should adapt its tracks or contain the overflow.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed label track and min-content swatch tracks exceed narrow width
- confidence: sure

## Narrow Lines samples collapse until the line tokens cannot be seen
- where: packages/ui/src/components/Foundations/Foundations.module.css:391 (.borderRow.lineRow)
- scenario: Open Foundations Lines in a narrow story pane → the stage padding, fixed 200-pixel token column, two 16-pixel gaps, and caption's minimum width consume the row. The middle column can shrink to zero, and its width:100% line has no visible length. A narrow layout should still show the line sample.
- evidence: read
- severity: low
- fix:
- size: function
- cause: sample track has a zero minimum beside fixed and intrinsic tracks
- confidence: sure

## Files read

packages/ui/src/components/FloatingPanel/FloatingPanel.tsx
packages/ui/src/components/FloatingPanel/dragPlacement.ts
packages/ui/src/components/FloatingPanel/index.ts
packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts
packages/ui/src/components/FontOptions/fontOptions.ts
packages/ui/src/components/FontOptions/index.ts
packages/ui/src/components/Foundations/Foundations.module.css
<!-- done: 14 findings, files read: 7 -->
