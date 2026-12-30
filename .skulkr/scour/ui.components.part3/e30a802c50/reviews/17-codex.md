## Trigger-backed dialogs drop their onOpenChange callback
- where: packages/ui/src/components/Dialog/useOpenState.ts:33 (useOpenState)
- scenario: Render a ContainedModal inside a DialogTrigger with onOpenChange supplied on the modal and open/defaultOpen omitted. Dismiss the open modal. Its exposed state delegates directly to the trigger, which closes the modal without notifying the modal's callback.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: trigger delegation bypasses callback
- confidence: sure

## Drag ghost copies lose SVG gradients defined inside the dragged element
- where: packages/ui/src/components/DragGhost/ghostCopy.ts:14 (ghostCopy)
- scenario: Drag a row containing an SVG with a local gradient referenced by fill="url(#gradient)". The copy strips the gradient ID and retains the URL. It can resolve against a different SVG's definition, or lose the fill if the original definition leaves the document during the drag. The ghost should have a self-contained reference to its copied gradient.
- evidence: read
- severity: low
- fix:
- size: function
- cause: IDs removed without preserving internal references
- confidence: sure

## A rotated portal displaces a drag ghost from its client-space top-left
- where: packages/ui/src/components/DragGhost/DragGhost.tsx:29 (DragGhost)
- scenario: Drag from a list under a themed portal host rotated 90 degrees. At that rotation the local top-left maps to the right edge of the visible box, with the offset depending on the local height. The component converts the requested point to local coordinates and corrects only signed per-axis reflections, so the drawn ghost misses the requested client-space top-left.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bounding-box correction assumes axis alignment
- confidence: sure

## Renaming or switching an effect can discard methods promised by the result type
- where: packages/ui/src/components/EffectList/EffectList.tsx:32 (edited)
- scenario: Give EffectList a class-backed effect with ordinary instance fields and a prototype method such as serialize(). Reorder preserves the instance, but editing its name or toggling its switch emits a spread object. The edited type still promises serialize(), and a consumer saving that edited item by calling it throws.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: plain-object copy asserted to preserve generic members
- confidence: sure

## Alt+Down reorders a card instead of opening its native select
- where: packages/ui/src/components/EffectList/EffectList.tsx:134 (nudge)
- scenario: Put an EasingPicker in renderBody of the first of two cards. Focus its native select and press the native Alt+Down shortcut to open the choices. The key bubbles to the card, which prevents the native action and moves the card. The focused select should retain its own menu shortcut.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: card shortcut captures a descendant control's native key
- confidence: sure

## Inline style changes can leave a FitLabel on a stale abbreviation
- where: packages/ui/src/components/FitLabel/FitLabel.tsx:239 (useFitScope)
- scenario: In a strip with a fixed inline width, shorten a label because a sibling takes most of the room. Then reduce the sibling's inline width via React's style prop without changing any class, label forms or observed element size. The strip receives no resize or watched mutation, and the label stays short even though its full form fits.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mutation filter omits layout-affecting inline styles
- confidence: sure

## Floating panels lose alignment with a scrolling explicit container
- where: packages/ui/src/components/FloatingPanel/floatingBoxes.ts:105 (useFloatingBoxes)
- scenario: Anchor a panel to a workspace used as containerRef, with the panel positioned as a sibling of a scrolling pane that contains the workspace. Scroll the pane while the workspace and the panel's containing block keep their sizes. The workspace moves in client space but the hook only remeasures on resize or drag start, so the panel stays at its old origin until another measurement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: container origin invalidated only by size changes
- confidence: sure

## A parent's no-drag region disables dragging inside a nested floating panel
- where: packages/ui/src/components/FloatingPanel/useFloatingPlacement.ts:53 (isInteractive)
- scenario: Put a nested FloatingPanel inside an outer panel's data-no-drag child so presses on that region leave the outer panel alone. Press the inner panel's plain header. Its path scan sees the outer marker beyond the inner panel and rejects the drag too. The marker should apply to the outer panel whose child carries it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: marker lookup extends beyond the panel
- confidence: sure

## Foundations text samples overflow narrow preview panes
- where: packages/ui/src/components/Foundations/Foundations.module.css:61 (textRow)
- scenario: Open the Text story in a 250px-wide preview with padded layout. The token column always takes 200px and the gap takes another 16px. The remaining 1fr column retains its minimum content width, including whole words such as “jumps” and “accent”, so samples extend beyond the pane instead of fitting the available width.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed first column and automatic second-column minimum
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

<!-- done: 9 findings, files read: 50 -->
