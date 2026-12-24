## A held easing select still has a native activation path on touch
- where: packages/ui/src/components/EasingPicker/EasingPicker.tsx:75 (EasingPicker)
- scenario: Tap a read-only easing menu on a mobile browser that opens the native picker on touch activation → the control only cancels mouse down and keyboard events, so the native picker can open even though the callback refuses the resulting choice. The held menu should stay shut.
- evidence: read
- severity: low
- size: function
- cause: hold intercepts mouse and keyboard input only
- confidence: likely

## Reusing a facet tree story creates duplicate control targets
- where: packages/ui/src/components/Disclosure/Disclosure.stories.tsx:56 (FacetTree)
- scenario: Render two FacetTree examples in one document → both Brackets buttons reference the same ID and both Brackets panels declare it. The second button's aria-controls can resolve to the first tree's panel.
- evidence: read
- severity: low
- size: function
- cause: panel IDs lack an instance prefix
- confidence: sure

## Closing an effect's settings can leave focus on the document
- where: packages/ui/src/components/EffectList/EffectList.tsx:180 (EffectList)
- scenario: Focus the Strength field in the open story card, then have the owner clear or change selected (for example through a keyboard shortcut) → the field is removed and focus falls back to the page. The card stays in the list, so the removed-row focus keeper finds neither a removed row nor a replacement element. Focus should fall back to the closing card's number when nothing else took it.
- evidence: read
- severity: medium
- size: function
- cause: focus recovery tracks row removal but misses body removal
- confidence: sure

## A stationary fit scope misses shorter replacement labels rendered as elements
- where: packages/ui/src/components/FitLabel/FitLabel.tsx:224 (FitLabel)
- scenario: Supply forms such as [<span>Layer: Background</span>, <span>Bg</span>] inside a fixed-width scope and let it step down, then change the full form to <span>Layer: A</span> at the same width → the short form stays selected even when the new full form fits. For element forms, the registration only keys on the number of forms and the observed box has not resized.
- evidence: read
- severity: medium
- size: design
- cause: element form changes do not invalidate the fit
- confidence: sure

## A fit room can keep its overflow mark after its content fits
- where: packages/ui/src/components/FitLabel/fitRoom.ts:67 (settleSpent)
- scenario: A fixed-width status scope is marked spent while a long non-label child overflows beside its labels. The child is removed and the box gets shorter at the same width → ResizeObserver requests a recheck, but the spent mark remains because the width never increased. The scope should clear its overflow mark once the content fits.
- evidence: read
- severity: low
- size: function
- cause: spent clearance checks only width growth
- confidence: sure

## A scale scope leaves its custom property behind when its host is replaced
- where: packages/ui/src/components/FitLabel/fitScale.ts:114 (ScaleStage.detach)
- scenario: Keep a useFitScope mounted while replacing the host under its ref, with the same scale options and equivalent members → the stage stays attached and the previous host retains its custom property. The new host can receive no property because resolve returns early when the numeric scale matches. The property should move with the host.
- evidence: read
- severity: medium
- size: function
- cause: stage tracks scale value but does not track the host it wrote to
- confidence: sure

## A ghost under a mirrored theme host gets an invalid width and the wrong edge
- where: packages/ui/src/components/DragGhost/DragGhost.tsx:32 (DragGhost)
- scenario: Drag a 40px list row under a themed fixed containing block with scaleX(-1) → fixedSeat reports x scale -1, and the ghost sets width to -40px, which CSS rejects. Its left coordinate also aligns the reflected right edge with the requested client-space left edge. The ghost should keep the supplied width and top-left.
- evidence: read
- severity: medium
- size: function
- cause: signed coordinate scale is used directly for width and edge placement
- confidence: sure

## A floating panel keeps a stale origin when its reference container moves without resizing
- where: packages/ui/src/components/FloatingPanel/floatingBoxes.ts:103 (useFloatingBoxes)
- scenario: Use containerRef for a static child inside a positioned host and move the child down by inserting a sibling above it while keeping both measured boxes the same size → the panel stays at its old position. The element identities still match and neither ResizeObserver sees a size change. The panel should stay anchored to the reference container.
- evidence: read
- severity: medium
- size: design
- cause: position invalidation depends on resize or element replacement
- confidence: sure

## Dragging a floating panel in a mirrored host moves it away from the pointer
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:122 (useFloatingPlacement)
- scenario: Drag an unsnapped panel left in a positioned host with scaleX(-1) → scaleOf divides a positive bounding-box width by a positive layout width, so a negative client delta moves the panel left in layout space and right on screen. The panel should follow the pointer.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/FloatingPanel/floatingBoxes.ts
- size: function
- cause: bounding-box size loses the transform direction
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

<!-- done: 9 findings, files read: 46 -->
