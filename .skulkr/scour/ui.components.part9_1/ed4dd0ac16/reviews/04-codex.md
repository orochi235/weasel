## The last selected tab stays selected when every tab becomes disabled
- where: packages/ui/src/components/Tabs/Tabs.tsx:94 (KeepChosen)
- scenario: Start with an uncontrolled list with A selected and B disabled, then disable A. The fallback search returns null and leaves A selected and its panel visible. With the same disabled tabs on first mount and no default, there is no selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no state transition for an empty set of enabled tabs
- confidence: sure

## A vertical tab set applies vertical styling to nested horizontal tabs
- where: packages/ui/src/components/Tabs/Tabs.module.css:23 (.tabs[data-orientation="vertical"] .list)
- scenario: Render horizontal tabs inside a vertical tab's panel. The inner list stacks its buttons vertically and draws a side border and side selection marker, while its horizontal keyboard navigation still uses Left and Right.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: orientation selectors match across tab set boundaries
- confidence: sure

## The controlled disabled-tab warning repeats for the same key
- where: packages/ui/src/components/Tabs/Tabs.tsx:104 (WarnHeldShown)
- scenario: Change a controlled selection from disabled A to disabled B and back to disabled A. A warns twice, despite the stated once-per-key behavior.
- evidence: read
- severity: low
- fix:
- size: line
- cause: only the most recently warned key is stored
- confidence: sure

## A Switch with an empty conditional label loses its Field name
- where: packages/ui/src/components/Switch/Switch.tsx:67 (Switch)
- scenario: Render a Switch inside a Field labeled Snap with children={showInlineLabel && 'Snap'} and showInlineLabel false. React draws no inline label, but the wrapper reports itself labeled, drops the Field's accessible name, and tells the Field label to stop targeting the input.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: defined children are treated as rendered label content
- confidence: sure

## Unbroken toast text spills outside its card and can leave the viewport
- where: packages/ui/src/components/Toast/Toast.module.css:47 (.content)
- scenario: Show an export failure containing a long filename with no spaces. The card width is capped and its text flex item can shrink, but the filename cannot wrap and paints past the card, through the dismiss control or off the viewport.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the shrinking content column has no emergency text wrapping
- confidence: sure

## A tall toast stack puts sticky notifications beyond the reachable edge
- where: packages/ui/src/components/Toast/Toast.module.css:1 (.region)
- scenario: On a short viewport or in a small positioned host, add five sticky toasts with multi-line descriptions. The fixed or absolute stack grows past the opposite edge with no scroll area, leaving older visible notifications and their dismiss buttons out of reach.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stack height is unconstrained and overflow is not scrollable
- confidence: sure

## The interactive Toast story shares sticky notifications across mounts
- where: packages/ui/src/components/Toast/Toast.stories.tsx:14 (Interactive)
- scenario: Add the sticky danger toast, leave the story, and reopen it without reloading the module. The new story still shows the old notification because the queue survives unmount. With two mounted previews, a click in one shows the same toast in both.
- evidence: read
- severity: low
- fix:
- size: function
- cause: interactive story queue lives at module scope
- confidence: sure

## Vertical curved tabs draw an extra straight rule at the edge of the track box
- where: packages/ui/src/components/Tabs/Tabs.module.css:23 (.tabs[data-orientation="vertical"] .list)
- scenario: Put a vertical Tabs inside an Along arc. The joined tablist is positioned over the whole track box and removes the bottom border, but retains the vertical list's inline-end border. The user sees both the curved rule and an unrelated straight line on the side of the box.
- evidence: read
- severity: low
- fix:
- size: line
- cause: curved-list styling clears only the horizontal border
- confidence: sure

## Replacing an older ToastRegion's queue makes it steal command refusals
- where: packages/ui/src/components/Toast/Toast.tsx:84 (ToastRegion)
- scenario: Mount two refusal-enabled regions with distinct queues, then change the older region's queue prop while it stays mounted. The next refused command appears in the older region, although the region mounted last is still enabled and mounted.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Toast/refusals.ts
- size: function
- cause: a queue change renews the region's position in mount order
- confidence: sure

## Files read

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
packages/ui/src/components/Tabs/lab/TabsArc.stories.module.css
packages/ui/src/components/Tabs/lab/TabsArc.stories.tsx
packages/ui/src/components/Tabs/lab/TabsArcView.tsx
packages/ui/src/components/TextArea/TextArea.module.css
packages/ui/src/components/TextArea/TextArea.stories.tsx
packages/ui/src/components/TextArea/TextArea.tsx
packages/ui/src/components/TextArea/index.ts
packages/ui/src/components/Toast/Toast.module.css
packages/ui/src/components/Toast/Toast.stories.module.css
packages/ui/src/components/Toast/Toast.stories.tsx
packages/ui/src/components/Toast/Toast.tsx

<!-- done: 9 findings, files read: 21 -->
