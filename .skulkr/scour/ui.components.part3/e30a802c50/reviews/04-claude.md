## EffectList's focus fallback to a card's number uses a composed CSS-module class as a selector, so it never matches
- where: packages/ui/src/components/EffectList/EffectList.tsx:91 (EffectList, useRemovedRowFocus callback)
- scenario: a card with no reachable `[data-effect-remove]` button (`removable={false}`, where the consumer removes cards itself, or a list held with no reason, whose remove button is natively disabled) falls back to `` card.querySelector(`.${s.number}`) ``. `.number` in EffectList.module.css `composes: numeric from '@weasel-js/theme/numeric.module.css'`, so `s.number` is two class names ("EffectList_number__x numeric_numeric__y"). The selector becomes `.EffectList_number__x numeric_numeric__y`, a descendant selector for an element *type* `numeric_numeric__y`, which matches nothing; focus is lost to `<body>` instead of landing on the number. Should select on the first token (or a data attribute, as the remove button does).
- evidence: read
- severity: medium
- fix: packages/ui/src/components/EffectList/EffectList.tsx, packages/ui/src/components/EffectList/EffectCard.tsx
- size: line
- cause: composed class string used as a selector
- confidence: likely

## FillStrokeSwatch's open paint editor keeps forwarding edits after the swatch becomes disabled or read-only by its own props
- where: packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.tsx:97 (Chip, PaintEditorPopover onInput/onChange)
- scenario: a chip's editor is open; the app then passes `disabled` or `readOnly` to the swatch (e.g. the selection changed to a locked object). The trigger is re-marked, but `open` stays true and `onInput`/`onChange` call `props.onInput`/`props.onChange` with no `held.refuses` check. `PaintEditorPopover` reads no hold of its own, and the Chip sits outside `hold.scope`, so its fields aren't held by the swatch's own props either. Edits keep reaching the app while the swatch claims to refuse them. Should gate both callbacks on `held.refuses` (and close the editor when held).
- evidence: read
- severity: medium
- size: function
- cause: editor callbacks not gated by hold
- confidence: likely

## A nested fit scope measures --fit-natural at its outer scope's step, not at its full forms
- where: packages/ui/src/components/FitLabel/FitLabel.tsx:191 (useFitScope main layout effect, `prepareRoom(el, room, depth, own === 0)`)
- scenario: a scope nested in another (the `Nested` story) whose outer scope has stepped to 1 or more. The inner scope's labels render `forms[max(own, outer.step)]`, but `prepareRoom` is told it is at full forms whenever the inner `own === 0`, so `--fit-natural` records the width at the outer's shortened forms and `measured` stays true. When the outer later resets to full forms, the inner's floor (`min-inline-size: min(var(--fit-natural), 100%)`) is too small for its full forms, unlike a top-level scope. The test should be the effective `step === 0`.
- evidence: read
- severity: low
- size: line
- cause: own step used where effective step meant
- confidence: likely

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
