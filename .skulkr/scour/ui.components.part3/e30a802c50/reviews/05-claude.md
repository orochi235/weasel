## FillStrokeSwatch's open paint editor keeps committing edits after the swatch becomes disabled or read-only
- where: packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.tsx:96 (Chip)
- scenario: a chip's editor is open and the app then sets `readOnly` or `disabled` on the swatch, for example because the selection moved to a locked object. The popover stays open (`open` is never closed when the hold turns on), and its `onInput`/`onChange` call `props.onInput`/`props.onChange` with no `held.refuses` check. The editor is not inside `hold.scope` either, so the swatch's own hold props never reach its controls, and `PaintEditorPopover` reads no hold of its own. Every later edit lands on the app. The swatch should refuse the edits (gate both callbacks on `held.refuses`) and close the editor once it is held.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.tsx
- size: function
- cause: editor callbacks not gated by the hold
- confidence: likely

## EasingPicker's curve preview clips the overshoot of the Back (and similar) easings
- where: packages/ui/src/components/EasingPicker/EasingPicker.tsx:44 (EasingPicker)
- scenario: picking `easeInBack` or `easeOutBack` (they are in `EASING_NAMES`, which is built from `EASINGS`) samples values below 0 or above 1, so the polyline's y runs outside the `0 0 100 100` viewBox. An HTML-embedded `<svg>` has `overflow: hidden` from the UA stylesheet, so the dip or overshoot is cut off and the preview looks like a flat-topped or flat-bottomed curve. The viewBox, or the sample mapping, should cover the sampled range.
- evidence: read
- severity: low
- fix: packages/ui/src/components/EasingPicker/EasingPicker.tsx
- size: line
- cause: fixed viewBox assumes output in [0, 1]
- confidence: likely

## The held-reason tooltip closes on pointer-out while the control still has focus, and on blur while the pointer is still over it
- where: packages/ui/src/components/Disabled/HoldReason.tsx:62 (follow)
- scenario: tab to a control that is disabled for a reason, so its tooltip opens on focus, then move the mouse across it and off. `pointerout` runs `leave` and sets `open` to false although focus is still on the control, so a keyboard user loses the reason. It also works the other way: hover the control, then let focus leave it, and the tooltip closes under the pointer. The tooltip should close only when neither hover nor focus holds it.
- evidence: read
- severity: low
- size: function
- cause: one shared close for hover and focus, with no tracking of either
- confidence: sure

## Files read
packages/ui/src/components/Disabled/Disabled.tsx
packages/ui/src/components/Disabled/HoldReason.tsx
packages/ui/src/components/Disabled/controlHold.tsx
packages/ui/src/components/Disabled/index.ts
packages/ui/src/components/Disabled/nativeHold.ts
packages/ui/src/components/Disabled/racHold.ts
packages/ui/src/components/Disabled/testing/holdCases.fixtures.tsx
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

<!-- done: 3 findings, files read: 46 -->
