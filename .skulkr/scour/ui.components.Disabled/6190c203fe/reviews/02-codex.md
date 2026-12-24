## Markdown punctuation changes the meaning of a hold reason in its tooltip
- where: packages/ui/src/components/Disabled/HoldReason.tsx:48 (useHoldReason)
- scenario: Disable an Input with reason `Expected * in the file name*`. The accessible description preserves the literal asterisks, while Tooltip parses string children as inline Markdown and hides the paired asterisks. Both presentations should convey the same literal reason.
- evidence: read
- severity: low
- size: line
- cause: literal reason passed through a Markdown text API
- confidence: sure

## Suppressing duplicate tooltips also drops the reason from nested focus targets
- where: packages/ui/src/components/Disabled/controlHold.tsx:98 (useControlHold)
- scenario: Tab to a seam in a BandEditor disabled with reason "Locked". The seam's nested Slider inherits a reachable disabled hold, but the outer ReasonTold suppresses the Slider's description ID along with its tooltip. The editor's tooltip still opens on descendant focus, while the seam has no accessible description for the reason. The seam should reference the same description as the editor's other focus targets.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Disabled/Disabled.tsx, packages/ui/src/components/Disabled/HoldReason.tsx
- size: design
- cause: one suppression flag controls the tooltip and description
- confidence: sure

## A focused control inside a shadow root misses its tooltip when it becomes held
- where: packages/ui/src/components/Disabled/HoldReason.tsx:69 (follow)
- scenario: Focus an Input mounted inside a shadow root, then set its disabled prop and disabledReason while it retains focus. The document reports the shadow host as activeElement, so follow decides the control is unfocused and the tooltip stays closed until focus leaves and returns or the pointer enters. The reason should open immediately, as it does for an already focused Input in the main document.
- evidence: read
- severity: medium
- size: line
- cause: reads document focus instead of focus in the control's root
- confidence: sure

## Held fixture accepts a multi-target control with some focus targets removed from reach
- where: packages/ui/src/components/Disabled/testing/holdCases.fixtures.tsx:90 (describeHold)
- scenario: If a disabled-with-reason BandEditor regression sets its seam thumbs to tabIndex=-1 while the range ends still work, the shared slider fixture passes its reachability assertion. Its description checks cover range ends only, by design. The fixture should compare reachability against the unheld targets so removing those tab stops fails the test. The same existential check is used for read-only.
- evidence: read
- severity: low
- size: function
- cause: coverage of any target stands in for coverage of the expected tab stops
- confidence: sure

## Held input paths share state even though unheld paths are verified independently
- where: packages/ui/src/components/Disabled/testing/holdCases.fixtures.tsx:42 (expectRefused)
- scenario: A held subject with a probe for an external store can have one faulty input path write a draft and a later path undo that write without calling a mock. The fixture checks wrote only after running both paths, so an observer of the store can see the forbidden draft while the assertion passes. Each held path should be checked in isolation against a fresh mount, like the unheld paths.
- evidence: read
- severity: low
- size: function
- cause: store-write assertion samples only the final state after multiple input paths
- confidence: likely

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
