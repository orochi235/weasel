## An explicit hidden easing label takes its name from the row
- where: packages/ui/src/components/EasingPicker/EasingPicker.tsx:47 (EasingPicker)
- scenario: Set label={false} on a picker inside the story's Fade ease row. The menu is named Fade ease, though explicit false documents the accessible name Easing and the row-derived name is documented as the contextual default.
- evidence: read
- severity: low
- size: line
- cause: explicit false and contextual default share a branch
- confidence: sure

## An easing picker loses a property row's rich label and label association
- where: packages/ui/src/components/EasingPicker/EasingPicker.tsx:68 (EasingPicker)
- scenario: Use the InARow story's grouped row with label={<strong>Fade ease</strong>}. The menu announces Easing because the picker only copies string labels. The row already provides labelId to name controls from its rendered label. In a non-grouped row the select also omits row.id, so the visible label cannot focus it.
- evidence: read
- severity: medium
- size: function
- cause: row label copied as text instead of linked by ID
- confidence: sure

## The drag ghost story leaves its pointer session active after the chip unmounts
- where: packages/ui/src/components/DragGhost/DragGhost.stories.tsx:27 (Chip)
- scenario: Start a drag and switch stories before releasing the pointer. The chip discards the handle returned by startThresholdDrag, leaving the session's document listeners and Escape registration active until a later terminal event. The story should cancel its session when the chip unmounts.
- evidence: read
- severity: low
- size: function
- cause: discarded cancellation handle
- confidence: sure

## A scope keeps a short label after replacing rich text with text that fits
- where: packages/ui/src/components/FitLabel/FitLabel.tsx:224 (FitLabel)
- scenario: In a fixed-width status line, use forms={[<strong>Selection: 30 objects</strong>, '30']} and let it step down, then change to forms={[<strong>Selection: 1</strong>, '1']}, whose full form fits. Both lists register only the same depth, their host width stays fixed, and the label remains at 1 instead of trying its full form.
- evidence: read
- severity: medium
- size: design
- cause: element forms tracked by count alone
- confidence: sure

## The shared scale stays on a replaced scope host and is missing from its replacement
- where: packages/ui/src/components/FitLabel/fitScale.ts:226 (useScaleStage)
- scenario: Give the ScaleStage story's host a different key while preserving the scope hook and its members. With the same cell sizes the shared scale resolves to the same number and write is skipped. The replacement has no scale custom property and uses the CSS default of 1. Cleanup reads the current ref, so it also cannot clear the former host's property.
- evidence: read
- severity: medium
- size: function
- cause: stage lifecycle tracks the ref object instead of the host element
- confidence: sure

## Changing the overflow predicate leaves fitting results stale
- where: packages/ui/src/components/FitLabel/FitLabel.tsx:190 (useFitScope)
- scenario: Supply the documented custom overflows predicate for a curved strip, then change the curve to create less room without changing the measured element or the labels. useLatest updates the predicate but its ref stays stable, so the fitting layout effect does not rerun and the labels can continue overflowing at their old forms.
- evidence: read
- severity: medium
- size: function
- cause: overflow changes omitted from fit invalidation
- confidence: sure

## A nested scope retains its old full-width floor after a label change
- where: packages/ui/src/components/FitLabel/fitRoom.ts:58 (forgetRoom)
- scenario: In a scope with the documented min-inline-size expression, change the label set while an outer scope still forces a short form. The inner scope forgets its measurement but retains --fit-natural from the old full forms. prepareRoom refuses a new measurement until the outer step reaches zero, leaving the new short content boxed out by the old floor throughout that interval.
- evidence: read
- severity: low
- size: line
- cause: invalidated width stays installed
- confidence: sure

## Floating panel drag converts travel using the container instead of the positioning block
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:114 (useFloatingPlacement)
- scenario: Pass a containerRef to an inset region scaled to 50% inside an unscaled positioned ancestor that also contains the panel. A 20px pointer move becomes 40px of left/top movement because the drag uses that region's scale. The panel's movement should use the containing block's scale.
- evidence: read
- severity: medium
- size: function
- cause: drag and layout use different coordinate systems
- confidence: sure

## A floating panel with an explicit container keeps an obsolete origin after position-only movement
- where: packages/ui/src/components/FloatingPanel/floatingBoxes.ts:103 (useFloatingBoxes)
- scenario: Put the explicit container in a flex row beside a collapsible sidebar. Opening the sidebar moves the container to the right without resizing it or the panel. The elements are identical and ResizeObserver delivers no size change, so the panel stays at the old location instead of following the container.
- evidence: read
- severity: medium
- size: design
- cause: origin invalidated only by identity and resize
- confidence: sure

## A panel in an iframe ignores the no-drag marker
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:52 (isInteractive)
- scenario: Portal the panel into a same-origin iframe and drag on an ordinary text span marked data-no-drag. The span's Element constructor comes from the iframe, so the composed path check misses it and starts a drag while the user tries to select text.
- evidence: read
- severity: low
- size: line
- cause: realm-specific Element check
- confidence: sure

## A reflected host makes the drag ghost drop its supplied width
- where: packages/ui/src/components/DragGhost/DragGhost.tsx:33 (DragGhost)
- scenario: Drag an item with an 80px ghost width inside a themed fixed containing block with transform: scaleX(-1). fixedSeat returns a negative x scale to represent reflection. Dividing 80px by it emits width: -80px, which CSS rejects, leaving the width to the ghost's content.
- evidence: read
- severity: low
- size: line
- cause: signed position scale used for a dimension
- confidence: sure

## Alt+Arrow in a portalled editor can reorder its effect card
- where: packages/ui/src/components/EffectList/EffectList.tsx:120 (EffectList)
- scenario: Render a fill/stroke editor in the open effect card and open its portalled paint editor. Press Alt+Down on a focusable part of that editor that does not handle the chord. React bubbles the key to the card despite the focus being outside its DOM, and the card moves down one. The card's reorder shortcut should apply when focus is within the card.
- evidence: read
- severity: medium
- size: line
- cause: no containment check on bubbled keyboard events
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

<!-- done: 12 findings, files read: 46 -->
