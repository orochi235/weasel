## Vertical tab bevel opens on the wrong edge under CSS-only RTL
- where: packages/ui/src/components/Tabs/Tabs.module.css:58 (vertical tab ::before)
- scenario: Put a vertical tab set in a subtree styled with direction: rtl but with no dir attribute. The logical inset extends the bevel to the left, while :dir(rtl) still follows document direction and the clip cuts the right edge. The open edge should face the panel on the left.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Tabs/Tabs.module.css
- size: function
- cause: physical clip side follows HTML direction while inset follows CSS direction
- confidence: sure

## A selected curved tab's marker leaves the rule across an inflection
- where: packages/ui/src/components/Tabs/TabRule.tsx:59 (TabRule)
- scenario: Select a wide tab centered near the inflection of an S-shaped track so it spans both bends. The base rule switches sides within the tab's span, while the marker stays on the side sampled at the tab center. The portion across the inflection draws parallel to the rule on its opposite side instead of highlighting it.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Tabs/TabRule.tsx
- size: function
- cause: marker samples one side across a multi-side interval
- confidence: sure

## Transparent toast stack space blocks clicks on the app underneath
- where: packages/ui/src/components/Toast/Toast.module.css:2 (.region)
- scenario: Show two sticky notifications over a corner toolbar. Click a toolbar button visible through the gap between the toast cards or in the 16px area reserved for shadows. The region's transparent box receives the pointer event, so the visible toolbar button cannot be used until the region moves or closes. The cards and scroll controls need to take input, while the space around the cards should leave the app reachable.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Toast/Toast.module.css
- size: function
- cause: the entire transparent scrolling region participates in pointer hit testing
- confidence: sure

## Disabled-tab warnings retain every dynamic tab ID for the lifetime of the tab set
- where: packages/ui/src/components/Tabs/Tabs.tsx:115 (WarnHeldShown)
- scenario: Keep a controlled document tab set mounted while opening and closing documents with distinct IDs. If a selected document becomes disabled while it stays selected, its key is recorded by the warning. Closing that document removes the tab, but its key stays in the warning set, so repeated document turnover grows the set even with a fixed maximum number of open tabs.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Tabs/Tabs.tsx
- size: function
- cause: once-per-key warning history has no eviction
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

<!-- done: 4 findings, files read: 19 -->
