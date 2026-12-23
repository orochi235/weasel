## Nested focus targets can lose the hold reason from their accessible description
- where: packages/ui/src/components/Disabled/controlHold.tsx:98 (useControlHold)
- scenario: Focus the nested scrub Slider in a Transport disabled for a reason. The scope suppresses the Slider's description because the Transport tells the reason, but the Transport only attaches its description ID to its own buttons. The scrub target needs an accessible description too. A tooltip opened by bubbling focus does not give the target that description.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Disabled/Disabled.tsx, packages/ui/src/components/Disabled/HoldReason.tsx
- size: design
- cause: reason deduplication shares text without sharing the description ID
- confidence: sure

## Focusable disabled text fields are announced as read-only
- where: packages/ui/src/components/Disabled/racHold.ts:21 (racHold)
- scenario: Put an Input inside Disabled with a reason. The wrapper spreads only isReadOnly and a data attribute onto React Aria's TextField, so its native input is exposed as read-only. The same input inside ReadOnly has the same accessibility state. Disabled with a reason should keep focus and refuse edits while also exposing that it is disabled, as the native and custom hold adapters do.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Input/Input.tsx, packages/ui/src/components/TextArea/TextArea.tsx, packages/ui/src/components/NumberField/NumberField.tsx
- size: design
- cause: the React Aria adapter uses read-only behavior without carrying separate disabled semantics to the focus target
- confidence: sure

## A hold applied synchronously from a final preview can strand that preview
- where: packages/ui/src/components/Disabled/heldCallbacks.ts:63 (createCallbackGate)
- scenario: A Slider uses onInput to echo the value and synchronously locks the control with flushSync when a keyboard step reaches a limit. The edit helper closes the step before sending its input/change pair. The preview reaches the caller, the hold commits, and the gate drops that pair's onChange and calls onCancel without restoring the preview. The accepted step needs a complete callback pair, or a cancellation needs to restore the pre-step value.
- evidence: read
- severity: medium
- size: design
- cause: a shared hold check splits the two notifications from an already-closed edit
- confidence: likely

## Shared hold tests accept an empty set of focus targets
- where: packages/ui/src/components/Disabled/testing/holdCases.fixtures.tsx:83 (describeHold)
- scenario: A multi-thumb Slider regression removes all thumbs only in the disabled-without-reason case. The targets query returns an empty array, input callbacks stay quiet, and the disabled case passes without checking any focus target. The case should require the held control to keep rendering its thumbs while removing them from the tab order.
- evidence: read
- severity: low
- size: function
- cause: checking reachability only inside a loop that can run zero times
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
