## The selected marker can leave the rule on an S-shaped tab list
- where: packages/ui/src/components/Tabs/TabRule.tsx:59 (TabRule)
- scenario: Select a wide tab that straddles an inflection in an S-shaped run. The rule changes sides within the tab's span, but the marker uses the side at the tab center across its whole span. Part of the marker runs on the opposite side from the rule it is meant to cover.
- evidence: read
- severity: low
- size: function
- cause: only the base rule splits at bend changes
- confidence: sure

## A curved tab list retains straight-list arrow navigation when set to vertical
- where: packages/ui/src/components/Tabs/TabListAlong.tsx:35 (TabListAlong)
- scenario: Use vertical Tabs inside the top arc of an Along, as in the curved orientation test. Tabs are laid out in the same across-the-arc reading order as a horizontal curved list, but the inner React Aria list still takes vertical orientation from Tabs. Left and Right do not traverse the visible row.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tabs/Tabs.tsx, packages/ui/src/components/Tabs/TabListAlong.tsx
- size: function
- cause: curve layout and keyboard orientation resolve independently
- confidence: likely

## Disabled-selection warnings retain keys for tabs that have been removed
- where: packages/ui/src/components/Tabs/Tabs.tsx:115 (WarnHeldShown)
- scenario: Keep a controlled editor tab set mounted and repeatedly replace the current document with another document whose selected tab is temporarily disabled during loading. Each unique document key warned about stays in the Set until the tab set unmounts, even after its tab disappears.
- evidence: read
- severity: low
- size: function
- cause: warning history has no collection-based eviction
- confidence: sure

## The standard palette's Green swatch changes color when identified by name in Basic
- where: packages/ui/src/components/SwatchStrip/palettes.ts:27 (STANDARD_PALETTE)
- scenario: Pick Green in Standard and switch to Basic. Basic identifies that exact color as Lime and calls a darker swatch Green. The accessible name Green identifies different colors in the two built-in pickers.
- evidence: read
- severity: low
- size: line
- cause: inconsistent naming of the same named swatch
- confidence: sure

## The toast region intercepts clicks in the transparent space around notifications
- where: packages/ui/src/components/Toast/Toast.module.css:19 (.region)
- scenario: A sticky bottom-right toast appears above an app with controls along the bottom edge. The CSS extends the region's hit box 16px beyond the visible toast and also fills the gaps between notifications. Clicking an underlying control in this transparent area hits the region, including when it is in the top layer.
- evidence: read
- severity: medium
- size: line
- cause: shadow padding and stack gaps share the interactive box
- confidence: sure

## A long action label can crowd out the title and dismiss button
- where: packages/ui/src/components/Toast/Toast.tsx:63 (ToastItem)
- scenario: Render a toast in a 200px-wide tool pane with a localized action label such as a long unbroken compound word. Title and description can wrap anywhere, but the action is a sibling flex item with its own intrinsic minimum. The row can overflow and push dismiss beyond the visible width.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Toast/Toast.module.css
- size: function
- cause: wrapping handles message text only
- confidence: likely

## The interactive toast story captures command refusals from the host
- where: packages/ui/src/components/Toast/Toast.stories.tsx:28 (InteractiveDemo)
- scenario: Mount the story in a workshop that already has a refusal-reporting region. The story mounts later, defaults refusals to true, and registers its private queue as the destination for refused commands. A refused host command appears in the demo stack instead of the host's stack.
- evidence: read
- severity: medium
- size: line
- cause: an isolated demo queue opts into the shared refusal listener
- confidence: sure

## A toast's manual popover can throw when the portal document is inactive
- where: packages/ui/src/components/Toast/Toast.tsx:127 (useTopLayer)
- scenario: Mount a region targeting an iframe body, then detach the iframe before a queued notification mounts the region. The explicit body passes the viewport check, and the ref calls showPopover in an inactive document, where the browser throws InvalidStateError.
- evidence: read
- severity: low
- size: function
- cause: API presence is checked without validating popover eligibility
- confidence: likely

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
<!-- done: 8 findings, files read: 19 -->
