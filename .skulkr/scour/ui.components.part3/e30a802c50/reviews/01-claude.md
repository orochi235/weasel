## A FitLabel whose forms change at the same length never refits its scope
- where: packages/ui/src/components/FitLabel/FitLabel.tsx:218 (FitLabel), with useFitScope's layout effect at :170
- scenario: a status line's label goes from `['Selection: 3 objects', '3 objects', '3']` to `['Selection: 12 objects', …]` (same number of forms). FitLabel's register effect depends only on `[register, depth]`, so it does not re-register; `labels` keeps its identity, so useFitScope's layout effect (deps `ref, depth, labels, own, check, …`) does not run, and the scope element's box is held to its room by CSS, so the ResizeObserver does not fire either. Longer text overflows (clipped under `overflow: hidden`) with no step taken, shorter text never retries a longer form, and `--fit-natural` stays measured for the old text. The scope should re-check when a label's content changes.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/FitLabel/FitLabel.tsx
- size: function
- cause: refit keyed on form count, not form content
- confidence: likely

## A nested scope measures `--fit-natural` at the outer scope's shortened forms
- where: packages/ui/src/components/FitLabel/FitLabel.tsx:181 (useFitScope, `prepareRoom(el, room, depth, own === 0)`)
- scenario: a nested scope (the `Nested` story's SegmentedBar inside a StatusLine) mounts while the outer scope is already at step ≥ 1 (a narrow window). Its own `own` is 0, so `prepareRoom` treats it as at full forms and records `--fit-natural` from labels actually drawn at `max(own, outer.step)` — the short forms — and sets `measured = true`. When the outer scope later widens back to step 0, the floor stays at the short-form width, so the inner box's `min-inline-size` no longer holds it at its full-form width. Full forms should mean the displayed step (`max(own, outer.step)`) is 0.
- evidence: read
- severity: low
- fix: packages/ui/src/components/FitLabel/FitLabel.tsx
- size: line
- cause: own step used where shown step is meant
- confidence: likely

## FillStrokeSwatch's open paint editor keeps changing paints after the swatch becomes held
- where: packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.tsx:98 (Chip, PaintEditorPopover onInput/onChange)
- scenario: a chip's editor is open and the app then holds the swatch (`readOnly`, `disabled`, or a surrounding `<Disabled>` / `<ReadOnly>` scope turns on, e.g. the selection gets locked). The popover stays open, it sits outside `hold.scope` (so its controls are not held), and its `onInput`/`onChange` call `props.onInput`/`props.onChange` without checking `held.refuses`. Edits keep reaching the app although the component documents that every paint change is refused while it is held. The editor should close, or its callbacks should go through the gate.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.tsx
- size: function
- cause: editor callbacks not gated by hold
- confidence: likely

## A held control's reason tooltip closes on pointer-out while focus is still inside it, and on blur while the pointer is still over it
- where: packages/ui/src/components/Disabled/HoldReason.tsx:65 (follow, `leave`)
- scenario: a keyboard user tabs to a held control (the tooltip opens on `focusin`) and then moves the mouse across and off it: `pointerout` runs `leave`, which closes the tooltip although the control still has focus. The reverse also happens: hover, then Tab away, and `focusout` closes it under the pointer. Each of hover and focus should close the tooltip only when the other is not also holding it open.
- evidence: read
- severity: low
- size: function
- cause: hover and focus share one open flag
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

<!-- done: 4 findings, files read: 46 -->
