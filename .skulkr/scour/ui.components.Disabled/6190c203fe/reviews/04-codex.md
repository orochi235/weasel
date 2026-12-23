## A touch contact starts the hold tooltip's hover timer
- where: packages/ui/src/components/Disabled/HoldReason.tsx:74 (follow)
- scenario: Tap a held control on a touchscreen that emits pointerover and pointerout for contact. A contact longer than the delay opens the hover tooltip during the touch, even if focus never enters the control. A touch contact should not be treated as durable hover.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Disabled/HoldReason.tsx
- size: line
- cause: pointerover starts the hover timer for touch
- confidence: likely

## Suppressing a repeated tooltip also drops the control's reason description
- where: packages/ui/src/components/Disabled/HoldReason.tsx:22 (useHoldReason)
- scenario: A disabled PropertyRow tells its reason in the label's PropertyHelp and wraps its Input in ReasonTold. When a keyboard user tabs directly to the Input, the hook drops the reason before generating aria-describedby. The row's FieldScope describes errors only, so the Input has no accessible description conveying why it is held. Deduplicating the visual tooltip should preserve a description association on the focus target.
- evidence: read
- severity: medium
- size: function
- cause: shared suppression for tooltips and accessible descriptions
- confidence: sure

## A hold reason can stay open after the focused child is removed
- where: packages/ui/src/components/Disabled/HoldReason.tsx:32 (useHoldReason)
- scenario: Focus a key in a Timeline held for a reason, then remove that key from the controlled tracks while leaving the same root and reason mounted. Where removing the focused DOM node dispatches no focusout, the listener closure still considers the root focused and keeps the tooltip visible. The tooltip should reflect focus on the surviving targets.
- evidence: read
- severity: medium
- size: function
- cause: focus is cached across child removal
- confidence: likely

## Shared hold tests can pass with no focus targets in a held state
- where: packages/ui/src/components/Disabled/testing/holdCases.fixtures.tsx:80 (describeHold)
- scenario: A subject with working unheld targets removes all of its controls under a nested disabled scope instead of leaving them reachable and described by Busy. The nested case checks descriptions only inside a loop, so an empty target and description list passes with all edit callbacks silent. The nested case should verify that the control retains a reachable, described target.
- evidence: read
- severity: low
- size: line
- cause: reachability and description checks are missing for an empty nested target list
- confidence: sure

## Files read
packages/ui/src/components/Disabled/Disabled.stories.tsx
packages/ui/src/components/Disabled/Disabled.tsx
packages/ui/src/components/Disabled/HoldReason.tsx
packages/ui/src/components/Disabled/controlHold.tsx
packages/ui/src/components/Disabled/held.css
packages/ui/src/components/Disabled/heldCallbacks.ts
packages/ui/src/components/Disabled/index.ts
packages/ui/src/components/Disabled/nativeHold.ts
packages/ui/src/components/Disabled/racHold.ts
packages/ui/src/components/Disabled/testing/holdCases.fixtures.tsx
<!-- done: 4 findings, files read: 10 -->
