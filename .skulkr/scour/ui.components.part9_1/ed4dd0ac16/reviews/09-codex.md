## A Switch thumb overlaps the track edge in vertical writing
- where: packages/ui/src/components/Switch/Switch.module.css:43 (.thumb)
- scenario: Render the switch in a vertical Japanese toolbar with writing-mode: vertical-rl. Inline-start maps to the physical top, so selection moves the thumb along the 16px dimension. At the selected 13px inset the 14px thumb hangs below the track. The track dimensions and thumb travel should use the same axes.
- evidence: read
- severity: low
- size: function
- cause: logical thumb travel paired with physical track dimensions
- confidence: sure

## The curved selection marker leaves the rule where a tab spans a bend reversal
- where: packages/ui/src/components/Tabs/TabRule.tsx:59 (TabRule)
- scenario: Select a wide tab whose span crosses the inflection in an S-shaped run. The base rule switches sides inside the span, but the marker uses the side at the tab center throughout, drawing the highlight on the opposite side from the rule over part of the span. The marker should follow the rule along the whole visible span.
- evidence: read
- severity: medium
- size: function
- cause: one bend sign reused for the entire marker
- confidence: sure

## A tab panel passes its enclosing curved track to nested tab sets
- where: packages/ui/src/components/Tabs/Tabs.tsx:200 (TabPanel)
- scenario: Put Tabs inside a curved Along and render a second Tabs inside the selected TabPanel. The panel clears the slot channel but leaves the run context alone. The inner Tabs creates its own slots and its TabList then reads the outer shape and lays itself out on a second curve. The panel should allow an ordinary nested tab list to lay out straight unless its own contents opt into a run.
- evidence: read
- severity: medium
- size: line
- cause: panel resets slots without resetting the run
- confidence: sure

## A long toast action label can push the dismiss button outside a narrow stack
- where: packages/ui/src/components/Toast/Toast.tsx:63 (ToastItem)
- scenario: Show a sticky toast with an action labeled “Restore all previously deleted layers” in a narrow contained stack. The toast text can shrink to zero, while the Button label stays on one line and keeps its intrinsic minimum width. The action and dismiss button can overflow the region horizontally, requiring sideways scrolling to dismiss. The toast should keep its text and both controls reachable within the stack width.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Toast/Toast.module.css
- size: function
- cause: only the message column can shrink or wrap
- confidence: sure

## Opening the Toast story can redirect host command refusals into its demo queue
- where: packages/ui/src/components/Toast/Toast.stories.tsx:28 (InteractiveDemo)
- scenario: Open the interactive story in a host that already has a ToastRegion and trigger a refused host keyboard command. The story's newly mounted region registers as the global refusal recipient and routes the notification to its private demo queue. The demo's sample buttons should use that queue while refused host commands continue reaching the host region.
- evidence: read
- severity: low
- size: line
- cause: demo inherits global refusal registration by default
- confidence: sure

## Files read
packages/ui/src/components/SwatchStrip/palettes.ts
packages/ui/src/components/Switch/Switch.module.css
packages/ui/src/components/Switch/Switch.stories.tsx
packages/ui/src/components/Switch/Switch.tsx
packages/ui/src/components/Switch/index.ts
packages/ui/src/components/Tabs/TabListAlong.tsx
packages/ui/src/components/Tabs/TabRule.tsx
packages/ui/src/components/Tabs/Tabs.module.css
packages/ui/src/components/Tabs/Tabs.stories.tsx
packages/ui/src/components/Tabs/Tabs.tsx
packages/ui/src/components/Tabs/index.ts
packages/ui/src/components/TextArea/TextArea.module.css
packages/ui/src/components/TextArea/TextArea.stories.tsx
packages/ui/src/components/TextArea/TextArea.tsx
packages/ui/src/components/TextArea/index.ts
packages/ui/src/components/Toast/Toast.module.css
packages/ui/src/components/Toast/Toast.stories.module.css
packages/ui/src/components/Toast/Toast.stories.tsx
packages/ui/src/components/Toast/Toast.tsx
<!-- done: 5 findings, files read: 19 -->
