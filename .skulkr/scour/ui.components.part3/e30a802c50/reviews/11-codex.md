## A reflected drag host makes a supplied ghost width negative
- where: packages/ui/src/components/DragGhost/DragGhost.tsx:33 (DragGhost)
- scenario: Drag an 80px item from a themed host with scaleX(-1). fixedSeat intentionally returns a negative horizontal scale. The ghost computes a negative CSS width, which is invalid, and falls back to its intrinsic width. The copied row should retain its measured width.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/DragGhost/DragGhost.tsx
- size: line
- cause: signed coordinate scale reused for length
- confidence: sure

## An explicitly hidden easing label silently uses the property row name
- where: packages/ui/src/components/EasingPicker/EasingPicker.tsx:47 (EasingPicker)
- scenario: Put an EasingPicker with label={false} in a string-labelled Fade row. Its prop promises an accessible name of Easing for explicit false and the row's name when the row supplies the default. Both paths are collapsed into shown=false, so the explicit case also announces Fade.
- evidence: read
- severity: low
- fix: packages/ui/src/components/EasingPicker/EasingPicker.tsx
- size: line
- cause: explicit false merged with contextual default
- confidence: sure

## Rows with a composed label lose that label in the easing menu
- where: packages/ui/src/components/EasingPicker/EasingPicker.tsx:47 (EasingPicker)
- scenario: Give PropertyRow a React label such as <span>Fade ease</span> and put EasingPicker in it without a label prop. The picker removes its visible label and forces aria-label=Easing, overriding the row naming promised by the picker. Two such rows become indistinguishable by their actual field names.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/EasingPicker/EasingPicker.tsx
- size: function
- cause: contextual accessible name inferred from string labels only
- confidence: sure

## A card can claim reorder keys from a portalled editor
- where: packages/ui/src/components/EffectList/EffectList.tsx:125 (nudge)
- scenario: Open a portalled popup from a card body and use Alt+Down in that popup. If the popup leaves this key unprevented, React bubbles it through the card, whose nudge handler moves the card and prevents the key. Only events originating inside the card should move it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/EffectList/EffectList.tsx
- size: line
- cause: React bubbling treated as DOM containment
- confidence: sure

## Shift-activating an already open paint chip leaves its editor open
- where: packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.tsx:97 (Chip)
- scenario: Open the fill editor, then Shift-click its trigger while the editor is open. The shift branch toggles None and returns without setting open false. A trigger activation routed to this branch while open can leave the editor showing over a changed paint, despite the branch's documented closed result.
- evidence: read
- severity: low
- fix: packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.tsx
- size: line
- cause: toggle branch never closes the controlled popover
- confidence: likely

## FitLabel can stay shortened after React element labels become shorter
- where: packages/ui/src/components/FitLabel/FitLabel.tsx:224 (FitLabel)
- scenario: A segment has forms [<span>{label}</span>, '…'] and steps down while label is 'Background'. Rename it to 'Ink' in the same width. The form count and content key stay unchanged, so the scope never retries the first form even though Ink fits. The same issue can retain the measured natural width after an element label changes.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/FitLabel/FitLabel.tsx
- size: design
- cause: element forms tracked only by count
- confidence: sure

## Fit scopes can keep stale abbreviations when only the custom available length changes
- where: packages/ui/src/components/FitLabel/FitLabel.tsx:190 (useFitScope)
- scenario: BarAlong supplies an overflow callback comparing drawn lengths to run.length. Increase that run length by changing the path inside the same box. The room's clientWidth, label registrations and prior step can all stay the same. Updating the latest callback does not cause a fit pass, and even an overflow recheck would not retry the full forms at the same width.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/FitLabel/FitLabel.tsx, packages/ui/src/components/Bar/BarAlong.tsx
- size: design
- cause: retry keyed to physical width instead of custom available room
- confidence: sure

## The fit scope can leave its spent mark after the content fits
- where: packages/ui/src/components/FitLabel/fitRoom.ts:66 (settleSpent)
- scenario: In a horizontal fitted strip with a fixed width, hide or shorten an unregistered leading adornment so the last label forms now fit at the same width. Even if a fit pass runs, the old spent mark only clears on width growth. A layout or a status color driven by that mark continues to treat the strip as overflowing.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/FitLabel/fitRoom.ts, packages/ui/src/components/FitLabel/FitLabel.tsx
- size: function
- cause: spent validity depends solely on stored width
- confidence: sure

## Replacing the scale host loses its published shared scale
- where: packages/ui/src/components/FitLabel/fitScale.ts:226 (useScaleStage)
- scenario: Swap the host under a stable ref while keeping the hook and scale options, such as changing a fitted div to a footer. If the new cells measure at the same shared scale, resolve returns before writing to the new host. Its cells render at their CSS fallback size even though the scope already measured a smaller scale.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/FitLabel/fitScale.ts
- size: function
- cause: scale cache and attachment ignore host identity
- confidence: sure

## Two scale members on one element do not both update on resize
- where: packages/ui/src/components/FitLabel/fitScale.ts:127 (ScaleStage.join)
- scenario: Register two pieces of text under separate member IDs sharing one cell element as their room. The last ID overwrites the first in the reverse index, so only one fit is refreshed on resize. Leaving either member also unobserves the still-live member's element. Both registrations should continue measuring as their common room changes.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/FitLabel/fitScale.ts
- size: function
- cause: reverse index and observer ownership assume one ID per element
- confidence: sure

## Moving a separate container without resizing leaves the panel behind
- where: packages/ui/src/components/FloatingPanel/floatingBoxes.ts:103 (useFloatingBoxes)
- scenario: Supply a static wrapper as containerRef inside a positioned block and expand a toolbar above that wrapper without changing either measured box's dimensions. Its offset in the panel's containing block changes. Both observers stay quiet, and even a rerender with the same two elements skips origin measurement, so the panel remains at its old coordinates.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/FloatingPanel/floatingBoxes.ts
- size: function
- cause: origin invalidated only by element changes and resize
- confidence: sure

## A drag inside a mirrored container moves opposite to the pointer
- where: packages/ui/src/components/FloatingPanel/floatingBoxes.ts:36 (scaleOf)
- scenario: Apply scaleX(-1) to the positioned host and drag the panel right. The bounding rectangle still has a positive width, so scaleOf reports a positive factor and the hook adds rightward travel as a positive local coordinate. The mirror displays that as leftward travel. The box should follow the pointer in screen space.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/FloatingPanel/floatingBoxes.ts, packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts
- size: design
- cause: unsigned bounding dimensions used for the coordinate transform
- confidence: sure

## A second drag can jump back to a controlled panel's old placement
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:112 (useFloatingPlacement)
- scenario: A controlled owner persists positions asynchronously. Drop the panel far from its prop placement and immediately drag again while the drop position is still displayed. begin clears the displayed position and computes its base from the old prop, so the panel jumps and the second result uses the wrong origin.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts
- size: function
- cause: new drag seeded from controlled prop instead of visible placement
- confidence: sure

## A pending registered font is shown as though its face were already available
- where: packages/ui/src/components/FontOptions/fontOptions.ts:41 (listedLabel)
- scenario: Open the family picker for the current family while its newly registered outline is still loading. The family enters the list because only failed outlines are filtered. resolveFontVariant returns no face and no substitution while pending, and listedLabel uses the bare name. The current option should indicate the face is still loading, just as the family picker distinguishes a missing face from one that paints.
- evidence: read
- severity: low
- fix: packages/ui/src/components/FontOptions/fontOptions.ts
- size: function
- cause: listed name only checks substitution and ignores unresolved faces
- confidence: sure

## Files read

packages/ui/src/components/Dialog/Dialog.stories.tsx
packages/ui/src/components/Dialog/Dialog.tsx
packages/ui/src/components/Dialog/index.ts
packages/ui/src/components/Disclosure/Disclosure.module.css
packages/ui/src/components/Disclosure/Disclosure.stories.module.css
packages/ui/src/components/Disclosure/Disclosure.stories.tsx
packages/ui/src/components/Disclosure/Disclosure.tsx
packages/ui/src/components/Disclosure/index.ts
packages/ui/src/components/DragGhost/DragGhost.module.css
packages/ui/src/components/DragGhost/DragGhost.stories.module.css
packages/ui/src/components/DragGhost/DragGhost.stories.tsx
packages/ui/src/components/DragGhost/DragGhost.tsx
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

<!-- done: 14 findings, files read: 46 -->
