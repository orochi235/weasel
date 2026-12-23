## Scoped children can lose the reason even though the parent has a description
- where: packages/ui/src/components/Disabled/controlHold.tsx:98 (useControlHold)
- scenario: Put a kit button in a DataGrid cell and disable the grid with a reason. The scope suppresses the button's own description and tooltip by matching the reason text. The grid's description is attached to its own focus targets and is not inherited by the button when it takes focus. Share the description ID with the child when suppressing duplicate markup.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Disabled/Disabled.tsx, packages/ui/src/components/Disabled/HoldReason.tsx, packages/ui/src/components/Tooltip/buttonTooltip.tsx
- size: design
- cause: reason suppression carries text without an accessible description reference
- confidence: likely

## The hold test can pass when a held control removes all its focus targets
- where: packages/ui/src/components/Disabled/testing/holdCases.fixtures.tsx:80 (describeHold)
- scenario: A control renders no target once disabled without a reason. The target loop makes no assertions, and the edit paths cannot reach anything, so the test passes even though the disabled control has disappeared. Assert that the expected targets remain rendered before checking reachability.
- evidence: read
- severity: low
- size: line
- cause: assertions over an empty target list
- confidence: sure

## A held BarPopover can bind its reason tooltip to a hidden portal anchor
- where: packages/ui/src/components/Disabled/HoldReason.tsx:31 (useHoldReason)
- scenario: Render a BarPopover with a disabled reason outside a themed portal host, with the default portal container. The trigger is followed by the Popover's hidden portal anchor before the reason span. The hook binds to that span, so focusing or hovering the still-reachable trigger never opens the reason tooltip. Accept the trigger as an explicit target for wrappers that render multiple DOM siblings.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Disabled/racHold.ts, packages/ui/src/components/Bar/BarPopover.tsx
- size: design
- cause: tooltip target inferred from the immediately preceding DOM sibling
- confidence: likely

## Held input paths share state in the refusal tests
- where: packages/ui/src/components/Disabled/testing/holdCases.fixtures.tsx:42 (expectRefused)
- scenario: A pointer path focuses a held control and a later keyboard path uses that same mount. The keyboard path can now take a different branch from a fresh mount, where the user would tab directly to the control without the pointer setup. A path that writes transient state can also have that write undone by a later path before wrote() is checked. Mount independently for each held path as the unheld case does.
- evidence: read
- severity: low
- size: function
- cause: all held paths run before the shared assertions
- confidence: sure

## A hold reason tooltip stays open when the focused user presses Escape
- where: packages/ui/src/components/Disabled/HoldReason.tsx:94 (follow)
- scenario: Tab into an Input disabled with a reason and press Escape while focus stays in it. The tooltip uses the standalone controlled Tooltip and the binding listens only for pointer and focus transitions. Escape does not close the tooltip as it does for a kit TooltipTrigger, so a keyboard user must move focus to dismiss it.
- evidence: read
- severity: medium
- size: function
- cause: standalone tooltip binding omits Escape dismissal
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
