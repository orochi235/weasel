## EffectList's focus fallback after a removal queries a composed CSS-module class as one selector, so it never finds the card's number
- where: packages/ui/src/components/EffectList/EffectList.tsx:91 (useRemovedRowFocus callback in EffectList)
- scenario: `.number` in EffectList.module.css `composes: numeric from '@weasel-js/theme/numeric.module.css'`, so `s.number` is two class names separated by a space (`_number_x _numeric_y`). `` `.${s.number}` `` becomes the selector `._number_x _numeric_y`, a descendant type selector that matches nothing. In a `removable={false}` list (no `[data-effect-remove]` button), when the consumer removes the card holding focus, focus should move to the next card's number; instead `querySelector` returns null and focus drops to the page.
- evidence: read
- severity: medium
- size: line
- cause: class string with spaces used as a selector
- confidence: likely

## Disclosure ignores a ReadOnly scope for behavior but still shows and describes the scope's read-only reason
- where: packages/ui/src/components/Disclosure/Disclosure.tsx:88 (Disclosure)
- fix: packages/ui/src/components/Disclosure/Disclosure.tsx, packages/ui/src/components/Disabled/nativeHold.ts
- scenario: `<ReadOnly reason="Shared"><Disclosure …/></ReadOnly>`. `useNativeHold` calls `useControlAccess`, which reads ReadOnlyContext, so `access` is `{ state: 'readOnly', reason: 'Shared' }`; `useHoldReason(access.reason)` then adds `aria-describedby` → "Shared" and a hover/focus tooltip "Shared" to a twisty that still folds normally. docs/unruled.md (2026-11-20) rules that Disclosure does not follow a `<ReadOnly>` scope; it should carry no read-only reason at all.
- evidence: read (controlAccess in packages/ui-logic/src/hold.ts:40 returns the read-only reason)
- severity: low
- size: function
- cause: hold reads read-only scope the control is ruled to ignore
- confidence: sure

## FillStrokeSwatch keeps forwarding edits from an already-open paint editor after it becomes held
- where: packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.tsx:101 (Chip)
- scenario: The user opens a chip's paint editor, then the swatch turns `disabled` or `readOnly` (say, a lock arrives from a collaborator, or the selection changes to a locked shape). The popover stays open, and its `onInput`/`onChange` call `props.onInput`/`props.onChange` with no `held.refuses` check, so paint changes still reach the app. The open trigger is gated on `held.refuses`, but the edit paths are not. They should be refused, or the editor should close.
- evidence: read
- severity: low
- size: function
- cause: refusal gated only at open, not at edit
- confidence: likely

## A held control's reason tooltip closes when the pointer leaves, even though keyboard focus is still on the control
- where: packages/ui/src/components/Disabled/HoldReason.tsx:66 (follow)
- scenario: A control that is disabled for a reason is focused by keyboard, which opens its tooltip. The pointer then passes over it and leaves: `pointerout`'s `leave` calls `setOpen(false)` even though focus is still inside `el`. The control stays focused but no longer shows the reason. The same happens the other way round: `focusout` closes a tooltip the pointer is still hovering. Each source should close the tooltip only when the other one is not still holding it open.
- evidence: read
- severity: low
- size: function
- cause: pointer and focus share one open flag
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
