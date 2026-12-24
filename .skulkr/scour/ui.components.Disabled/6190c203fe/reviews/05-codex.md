## A nested control that suppresses its reason also loses its accessible description
- where: packages/ui/src/components/Disabled/Disabled.tsx:119 (useUntoldReason)
- scenario: Tab directly to Swap in a FillStrokeSwatch disabled with a reason. The swatch's scope marks the reason as told, so the focused button gets no description ID from the hold and the swatch's hidden reason is unreferenced by that button. The parent tooltip can still appear, but the button should expose the reason to assistive technology.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Disabled/controlHold.tsx, packages/ui/src/components/Disabled/HoldReason.tsx
- size: design
- cause: Suppression discards both the tooltip and the description link
- confidence: sure

## Adding a hold reason to an already focused shadow-root control leaves its tooltip closed
- where: packages/ui/src/components/Disabled/HoldReason.tsx:69 (follow)
- scenario: Focus an Input in a shadow root, then disable it with a reason while the pointer is elsewhere. The input keeps focus, but the document's active element is the shadow host, so the initial check misses it and no focus event follows to open the reason tooltip.
- evidence: read
- severity: low
- size: line
- cause: Focus is read from the document instead of the control's root
- confidence: sure

## React Aria text fields announce reasoned disabled holds as read-only
- where: packages/ui/src/components/Disabled/racHold.ts:22 (racHold)
- scenario: Focus an Input with disabled and disabledReason set. React Aria receives isReadOnly and the CSS marker but no disabled accessibility state, so the input announces the same state as an otherwise equivalent readOnly Input. The disabled hold should expose its disabled state while retaining focus.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Input/Input.tsx, packages/ui/src/components/TextArea/TextArea.tsx, packages/ui/src/components/NumberField/NumberField.tsx
- size: function
- cause: Both reachable holds map to the same React Aria semantics
- confidence: sure

## Held fixture paths share state that the unheld fixture paths isolate
- where: packages/ui/src/components/Disabled/testing/holdCases.fixtures.tsx:42 (expectRefused)
- scenario: Register both an edit-start path and a keyboard step for a subject whose active edit suppresses keyboard steps. If a regression lets the first held path start an edit without emitting a callback, the second path can be suppressed and a held-guard regression in it passes. The helper mounts separately for each unheld path but should also exercise held paths in isolation.
- evidence: read
- severity: low
- size: function
- cause: Held paths run consecutively on one mount
- confidence: sure

## A hovered hold reason intercepts Escape on an unrelated control
- where: packages/ui/src/components/Disabled/HoldReason.tsx:47 (useHoldReason)
- scenario: Hover a disabled field until its reason appears while keyboard focus stays on another editor. Press Escape to cancel that editor's edit. The standalone Tooltip bypasses TooltipTrigger's Escape pass-through and React Aria stops the event at the document. Escape should still reach the focused editor, as it does with an ordinary tooltip opened elsewhere.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tooltip/Tooltip.tsx
- size: function
- cause: Standalone reason tooltip skips the trigger's Escape handling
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
<!-- done: 5 findings, files read: 10 -->
