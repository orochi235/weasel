## Explicitly hiding the easing label can change its accessible name
- where: packages/ui/src/components/EasingPicker/EasingPicker.tsx:47 (EasingPicker)
- scenario: Put a picker with label={false} in the Fade ease property row from the story. Its menu is named Fade ease even though the explicit false option promises the name Easing. The implementation conflates an explicit false with the default inside a row.
- evidence: read
- severity: low
- fix:
- size: line
- cause: explicit and implicit label omission share the same naming branch
- confidence: sure

## The drag-ghost story leaves its pointer session active when the chip unmounts
- where: packages/ui/src/components/DragGhost/DragGhost.stories.tsx:27 (FollowsThePointer)
- scenario: Start dragging and switch stories or remount the chip before releasing. The story discards the session's cancel handle, so unmount cannot remove the document pointer listeners and Escape registration. They remain until the session observes a terminating event, and its callbacks still target the old chip.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the component does not own the lifetime of the pointer session
- confidence: likely

## Alt+Arrow in a portaled editor can reorder its effect card
- where: packages/ui/src/components/EffectList/EffectList.tsx:120 (nudge)
- scenario: Render a dropdown or editor in renderBody and focus a control in its portal. An Alt+Arrow event the editor leaves unhandled bubbles through the React card tree even though the control is outside the card DOM. The card prevents the key's default and can reorder itself while the user is operating the overlay.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the card accepts React-bubbled keys without checking DOM containment
- confidence: sure

## Rendered label forms stay shortened after their content changes
- where: packages/ui/src/components/FitLabel/FitLabel.tsx:224 (FitLabel)
- scenario: In a fixed-width fit scope, use JSX forms [<strong>Selection: 100 objects</strong>, <strong>100</strong>] and narrow the scope until it shows the second form. Change the forms to [<strong>One object</strong>, <strong>1</strong>] while keeping the same width. The shorter full form now fits, but the label remains at step one because the registration key is still the number of forms.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: JSX form changes have no measurement invalidation
- confidence: sure

## The shared scale stays on the old host when a scope changes elements
- where: packages/ui/src/components/FitLabel/fitScale.ts:187 (ScaleStage.write)
- scenario: Keep a useFitScope hook with a scale stage mounted and switch its ref from one wrapper to another, for example when switching view modes. Hold the same member measurements in both wrappers. The old wrapper keeps its scale property, and resolve skips publishing to the new wrapper when the scale is unchanged. The new wrapper's CSS then uses its fallback scale.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scale publication caches the value without tracking the host
- confidence: sure

## Vertical fit scopes measure overflow on the wrong axis
- where: packages/ui/src/components/FitLabel/FitLabel.tsx:55 (overflowsBox)
- scenario: Use a fit scope with vertical-rl writing mode and a capped inline size for a vertical label strip. A full label overflowing down the strip raises scrollHeight while scrollWidth can still equal clientWidth. The default overflow test leaves the full form showing and never marks the strip spent. The natural inline size calculation and growth check also use physical width.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/FitLabel/fitRoom.ts
- size: design
- cause: inline fitting is hard-coded to physical width
- confidence: sure

## A second panel drag starts from the stale controlled position
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:118 (begin)
- scenario: Supply a stable placement and an onPlacementChange that saves asynchronously. Drop the box far from its original corner and grab it again before the save updates placement. The first drop is still visibly held, but the next drag adds its pointer delta to the original placement, making the box jump away from the pointer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drag baseline comes from the controlled prop instead of the displayed placement
- confidence: sure

## An explicit floating container can move without carrying its panel
- where: packages/ui/src/components/FloatingPanel/floatingBoxes.ts:103 (useFloatingBoxes)
- scenario: With a positioned outer shell, use containerRef for a static inner pane that shares the panel's outer offset parent. Expand a toolbar above the pane without resizing the pane or panel. Both element identities and measured sizes stay the same, so the cached origin never follows the pane's new top, even if the hook rerenders.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: relative origin is refreshed only on element replacement or resize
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

<!-- done: 8 findings, files read: 46 -->
