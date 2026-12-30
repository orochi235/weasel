## A trigger-owned contained dialog drops its own open-change callback
- where: packages/ui/src/components/Dialog/useOpenState.ts:33 (useOpenState)
- scenario: Render a contained Dialog under a DialogTrigger with onOpenChange for cleanup and leave open and defaultOpen unset. Escape and the built-in close button close the trigger, but the dialog callback never receives false. The callback should report the dismissal even when the trigger owns the state.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: trigger fallback bypasses the callback
- confidence: sure

## Switching on an effect through assistive technology can reuse Alt from an unrelated header click
- where: packages/ui/src/components/EffectList/EffectCard.tsx:67 (EffectCard)
- scenario: Alt-click the card's number, then activate its Run switch through an assistive command that dispatches a click without a pointerdown or keydown. The first click leaves the header-wide Alt flag true, so the unmodified switch activation solos the card and changes other cards. It should change only that switch.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: modifier state shared across independent controls
- confidence: likely

## Holding an EffectList mid-drag leaves its reorder gesture active
- where: packages/ui/src/components/EffectList/EffectList.tsx:112 (EffectList)
- scenario: Start dragging a card and set readOnly during the press. The list removes the pointer-down handler but the drag already on the container keeps updating the drop marker and can keep autoscrolling. If the owner lifts readOnly before release, the same old press can still reorder the list. Holding the list should end the reorder for the rest of the press.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hold omitted from reorderRefused
- confidence: sure

## A read-only effect card can be folded by keyboard but not by pointer
- where: packages/ui/src/components/EffectList/EffectCard.tsx:68 (EffectCard)
- scenario: Click a closed card's number after setting readOnly. EffectList has removed the pointer-down handler that reports ordinary presses, and ReorderHandle only calls onClick for clicks with detail 0. Enter still opens the card, but a mouse click does nothing even though a read-only list is documented to keep folding.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ReorderHandle/ReorderHandle.tsx
- size: function
- cause: pointer click delegated to an absent drag handler
- confidence: sure

## A fit scope mounted out of layout keeps a zero natural width after it appears
- where: packages/ui/src/components/FitLabel/fitRoom.ts:54 (prepareRoom)
- scenario: Mount the OwnScope story's status-line layout in a tab initially hidden by an ancestor with display:none. The first measurement publishes 0px as --fit-natural and marks it measured. Showing the tab gives the scope a real box, but the resize path does not invalidate that zero measurement. Its documented min-inline-size formula cannot hold the natural width when it later shortens.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/FitLabel/FitLabel.tsx
- size: function
- cause: unlaid-out measurement treated as final
- confidence: sure

## A fit scope with a moves predicate misses same-depth changes to an unseen full form
- where: packages/ui/src/components/FitLabel/FitLabel.tsx:200 (useFitScope)
- scenario: In a fitted BarLine using the menu overflow mode, a label showing its short form "Fit" has its full form changed from "Fit to selection" to "Fit" while its two-form count stays the same. FitLabel releases and registers it again, but the sorted depths compare equal, and the rendered short text does not mutate. The scope stays shortened with its old natural width until another event refits it, although the new full form already fits.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: equal depths conflated with unchanged forms
- confidence: sure

## A floating panel stays behind when its separate container moves without resizing
- where: packages/ui/src/components/FloatingPanel/floatingBoxes.ts:108 (useFloatingBoxes)
- scenario: Use the browser test's separate static wrapper as containerRef and change its margin-left from 70px to 120px inside the same sized positioned block, leaving the wrapper, panel and block dimensions unchanged. The element-identity check skips measuring and no resize observer detects the translation, so a corner-snapped panel stays 50px to the left until a press or resize happens.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: origin refreshed only for identity and size changes
- confidence: sure

## A rotated drag ghost misses its requested client-space top-left
- where: packages/ui/src/components/DragGhost/DragGhost.tsx:29 (DragGhost)
- scenario: Mount a non-centered ghost in a theme portal host rotated 30 degrees, as can happen when dragging a grid inside a rotated surface. The ghost maps at.left and at.top to its local origin. The rotated bottom-left projects farther left than that origin by half the ghost's local height, so its drawn top-left no longer matches the client-space drag placement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bounds corrected for axis reflections only
- confidence: sure

## A grid drag copy loses SVG paint references when portaled out of a shadow root
- where: packages/ui/src/components/DragGhost/ghostCopy.ts:14 (ghostCopy)
- scenario: Render a grid cell with an inline SVG ramp preview, using a local linearGradient id and a fill="url(#…)" reference. Put the grid inside a shadow root whose nearest themed portal host is outside it. DataGridGhost clones the row and portals it out, but the copy strips the gradient id and leaves the reference. The original definition is in the other tree, so the drag preview loses its gradient.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fragment references survive removal of their local targets
- confidence: sure

## The font family selector hides same-family weight and style fallbacks
- where: packages/ui/src/components/FontOptions/fontOptions.ts:31 (currentLabel)
- scenario: In the font property controls, select 700 italic for a family registered only at 400 normal. The atlas resolver returns its 400 normal entry and synthetic flags without a substituted family. The selector shows the bare family exactly as it does for a real 700 italic face, even though its weight and style inputs are documented to identify the variant that paints.
- evidence: read
- severity: low
- fix:
- size: function
- cause: variant fallback labeling checks only family substitution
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
