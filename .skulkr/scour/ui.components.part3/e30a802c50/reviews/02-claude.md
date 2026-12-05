## FillStrokeSwatch: an open paint editor keeps applying edits after the swatch becomes disabled or read-only
- where: packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.tsx:98 (Chip, PaintEditorPopover onInput/onChange)
- scenario: the user opens the Fill chip's editor; the app then disables the swatch, for example `disabledReason="Nothing selected"` once the selection clears, or wraps it in `<ReadOnly>`. The popover stays open (`open` state is never closed on hold) and every drag in it still calls `props.onInput` / `props.onChange`, so a held swatch still changes paint. The hold should close the editor or gate those callbacks, the way the trigger's `onClick` checks `held.refuses`.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.tsx
- size: function
- cause: hold checked only at open time, not on the editor's callbacks
- confidence: likely

## Disclosure inside a ReadOnly scope describes itself with the read-only reason, though read-only does not hold it
- where: packages/ui/src/components/Disclosure/Disclosure.tsx:86 (Disclosure)
- scenario: `<ReadOnly reason="Shared document"><DisclosureRow …/></ReadOnly>`. `useNativeHold` calls `useControlAccess`, which reads the ReadOnly context too, so `access.state` is `readOnly` with reason "Shared document". `useHoldReason(access.reason)` then adds `aria-describedby` and a hover/focus tooltip saying "Shared document" to a twisty that still folds normally. Every twisty in a read-only property panel pops a tooltip and is announced with a reason for a hold it does not have. It should take only the disabled hold, as `ReorderHandle` does through `useDisabled`.
- evidence: read (traced through `controlAccess` in packages/ui-logic/src/hold.ts:40)
- severity: low
- fix: packages/ui/src/components/Disclosure/Disclosure.tsx, packages/ui/src/components/Disabled/nativeHold.ts
- size: function
- cause: hold hook reads read-only scope for a control that read-only does not hold
- confidence: sure

## FillStrokeSwatch: read-only chips are marked aria-disabled and dimmed, though they still pick the target
- where: packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.tsx:139 (FillStrokeSwatch, `held.attrs` from `hold.button(true)`)
- scenario: inside `<ReadOnly reason="Shared">`, `hold.button(true)` gives each chip trigger `aria-disabled` and `data-disabled`. The CSS (`.chip:has(.trigger:is(:disabled,[data-disabled]))`) applies the disabled filter and a `not-allowed` cursor, and a screen reader announces "Fill, dimmed/unavailable". But the docs say, and the click/focus handlers do this, that a press on a read-only chip still sets the target. So the control works while being announced and drawn as disabled. Read-only should mark the trigger with something other than disabled, or not mark it at all.
- evidence: read
- severity: low
- fix: packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.tsx, packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.module.css
- size: line
- cause: `button(true)` used for a press that read-only allows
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
