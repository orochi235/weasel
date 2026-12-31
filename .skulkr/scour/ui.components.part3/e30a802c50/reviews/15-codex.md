## Contained modals drop the open-change callback when driven by a trigger
- where: packages/ui/src/components/Dialog/useOpenState.ts:33 (useOpenState)
- scenario: Give a ContainedModal under a DialogTrigger an onOpenChange observer and omit open and defaultOpen. Opening and dismissing it changes the trigger state but never calls the modal observer. Callout explicitly bridges this same trigger-driven path.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Dialog/ContainedModal.tsx
- size: function
- cause: trigger state bypasses callback reporting
- confidence: sure

## A drag copy can show a selected option for a single-select with no selection
- where: packages/ui/src/components/DragGhost/ghostCopy.ts:36 (copyLiveState)
- scenario: Copy a row containing a single-select whose options have loaded but whose saved value has no match, leaving selectedIndex at -1. Setting each copied option's selected property to false invokes the browser's single-select fallback, which can leave the first enabled option selected. The ghost should show the empty selection.
- evidence: read
- severity: low
- fix: packages/ui/src/components/DragGhost/ghostCopy.ts
- size: line
- cause: option setters invoke automatic selection
- confidence: likely

## An Alt press outside the switch can turn its next assistive activation into Solo
- where: packages/ui/src/components/EffectList/EffectCard.tsx:67 (EffectCard)
- scenario: Alt-click the card number, then activate that card's switch via an assistive action that dispatches click without a pointerdown or keydown. The header retained Alt from the number press and ORs it with the new click, so the switch changes the whole list instead of toggling its own item.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/EffectList/EffectCard.tsx
- size: function
- cause: modifier state shared across header controls and gestures
- confidence: sure

## Fit scopes miss content-size changes made through inline styles
- where: packages/ui/src/components/FitLabel/FitLabel.tsx:236 (useFitScope)
- scenario: In a fixed-size status line using FitScope, change a decorative sibling from display:none to display:inline through its React style prop. The host's box and the label registrations stay the same, so the observer never retries the fit and the labels can overflow. Hiding it through the same prop can also leave unnecessarily shortened labels.
- evidence: read
- severity: low
- fix: packages/ui/src/components/FitLabel/FitLabel.tsx
- size: function
- cause: mutation filter omits style
- confidence: sure

## A removed scale member can still receive a fit during the same batch
- where: packages/ui/src/components/FitLabel/fitScale.ts:211 (ScaleStage.flush)
- scenario: Two cells join the scale stage. When the first cell hears its fit, its callback removes or replaces the second member using the public leave or join method. The batch still calls the removed member's old callback with its captured fit. A member that was removed during delivery should receive no further callback.
- evidence: read
- severity: low
- fix: packages/ui/src/components/FitLabel/fitScale.ts
- size: function
- cause: delivery uses a snapshot without rechecking registration
- confidence: sure

## A drag ghost misses its requested corner and width inside a rotated host
- where: packages/ui/src/components/DragGhost/DragGhost.tsx:35 (DragGhost)
- scenario: Show a non-centered ghost in a themed host rotated 30 degrees, with a width from the dragged item's client rect. The converted point places the ghost's local origin there, but its rotated height extends left of that point. Its visual width also depends on both local dimensions, so dividing the requested width by the X-axis scale cannot recover the requested client width.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DragGhost/DragGhost.tsx
- size: design
- cause: placement compensates for axis reflections only
- confidence: sure

## A floating panel lags behind its separate container when the container moves without resizing
- where: packages/ui/src/components/FloatingPanel/floatingBoxes.ts:125 (useFloatingBoxes)
- scenario: Place a panel against a separate containerRef inside the same positioned host. Expanding a preceding sibling shifts the container down while the host, container and panel all retain their sizes. The panel keeps its old origin until a watched box resizes or a press forces measurement, leaving a corner-anchored panel floating over the previous location.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/FloatingPanel/floatingBoxes.ts
- size: design
- cause: relative origin invalidated only by size observations
- confidence: sure

## The font picker hides same-family weight and style fallback
- where: packages/ui/src/components/FontOptions/fontOptions.ts:35 (currentLabel)
- scenario: Select 700 italic for a family registered only with a regular 400 atlas. The resolver can serve that same family's atlas with synthetic flags and no substituted family. The option shows only the family name, even though the requested face is unavailable and the code promises to identify the variant that paints.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/FontOptions/fontOptions.ts
- size: function
- cause: label handles family substitution but ignores resolved weight and style
- confidence: sure

## Color-table swatches can shift out of alignment with their mode headings
- where: packages/ui/src/components/Foundations/Foundations.module.css:244 (.colorsRow)
- scenario: Narrow the Color tokens story until a translucent value and an opaque value have different min-content widths in the night and day columns. Each row computes its own grid tracks, so a row's day swatch can start at a different position from the day heading and from the swatches above it.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Foundations/Foundations.module.css
- size: function
- cause: row-local sizing of table columns
- confidence: sure

## The sample-size slider includes its changing value in its accessible name
- where: packages/ui/src/components/Foundations/Foundations.stories.tsx:88 (TextView)
- scenario: Focus the sample-size range with a screen reader and step from 18 to 19. The wrapping label includes the live 18px or 19px readout, so the range's name changes on each adjustment in addition to its own native value.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Foundations/Foundations.stories.tsx
- size: line
- cause: value readout inside the range label
- confidence: sure

## Files read

packages/ui/src/components/Dialog/useOpenState.ts
packages/ui/src/components/Disclosure/Disclosure.module.css
packages/ui/src/components/Disclosure/Disclosure.stories.module.css
packages/ui/src/components/Disclosure/Disclosure.stories.tsx
packages/ui/src/components/Disclosure/Disclosure.tsx
packages/ui/src/components/Disclosure/index.ts
packages/ui/src/components/DragGhost/DragGhost.module.css
packages/ui/src/components/DragGhost/DragGhost.stories.module.css
packages/ui/src/components/DragGhost/DragGhost.stories.tsx
packages/ui/src/components/DragGhost/DragGhost.tsx
packages/ui/src/components/DragGhost/ghostCopy.ts
packages/ui/src/components/DragGhost/index.ts
packages/ui/src/components/DragGrip/DragGrip.stories.module.css
packages/ui/src/components/DragGrip/DragGrip.stories.tsx
packages/ui/src/components/DragGrip/DragGrip.tsx
packages/ui/src/components/DragGrip/index.ts
packages/ui/src/components/EasingPicker/EasingPicker.module.css
packages/ui/src/components/EasingPicker/EasingPicker.stories.tsx
packages/ui/src/components/EasingPicker/EasingPicker.tsx
packages/ui/src/components/EasingPicker/index.ts
packages/ui/src/components/EffectList/EffectCard.tsx
packages/ui/src/components/EffectList/EffectList.module.css
packages/ui/src/components/EffectList/EffectList.stories.module.css
packages/ui/src/components/EffectList/EffectList.stories.tsx
packages/ui/src/components/EffectList/EffectList.tsx
packages/ui/src/components/EffectList/index.ts
packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.module.css
packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.stories.tsx
packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.tsx
packages/ui/src/components/FillStrokeSwatch/index.ts
packages/ui/src/components/FitLabel/FitLabel.stories.module.css
packages/ui/src/components/FitLabel/FitLabel.stories.tsx
packages/ui/src/components/FitLabel/FitLabel.tsx
packages/ui/src/components/FitLabel/fitRoom.ts
packages/ui/src/components/FitLabel/fitScale.ts
packages/ui/src/components/FitLabel/index.ts
packages/ui/src/components/FloatingPanel/FloatingPanel.module.css
packages/ui/src/components/FloatingPanel/FloatingPanel.stories.module.css
packages/ui/src/components/FloatingPanel/FloatingPanel.stories.tsx
packages/ui/src/components/FloatingPanel/FloatingPanel.tsx
packages/ui/src/components/FloatingPanel/dragPlacement.ts
packages/ui/src/components/FloatingPanel/floatingBoxes.ts
packages/ui/src/components/FloatingPanel/index.ts
packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts
packages/ui/src/components/FontOptions/fontOptions.ts
packages/ui/src/components/FontOptions/index.ts
packages/ui/src/components/Foundations/Foundations.module.css
packages/ui/src/components/Foundations/Foundations.stories.tsx
packages/ui/src/components/Foundations/colors.story.tsx
packages/ui/src/components/Foundations/fontFamilies.story.tsx

<!-- done: 10 findings, files read: 50 -->
