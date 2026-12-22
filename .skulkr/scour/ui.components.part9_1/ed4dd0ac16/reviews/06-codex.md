## A long toast action label can squeeze out the notification and hide its dismiss button
- where: packages/ui/src/components/Toast/Toast.module.css:66 (.content)
- scenario: Show a toast with a long translated action label in a narrow contained region. Only the title and description can break anywhere and only their flex item can shrink below its intrinsic width. The action can consume the row, collapsing the message and pushing the dismiss button into horizontal overflow.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Toast/Toast.tsx
- size: function
- cause: unbounded action width in a single flex row
- confidence: likely

## A later settings provider change can give an older toast region priority over a newer one
- where: packages/ui/src/components/Toast/Toast.tsx:90 (ToastRegion)
- scenario: Mount two regions on one queue with different TTL settings, then replace the older region's settings context value. The old region removes its reader and appends a new one, so subsequent toasts use its TTL even though the newer region is still mounted. The queue documents priority by mount order.
- evidence: read
- severity: low
- size: function
- cause: settings identity reorders registration
- confidence: sure

## The toast story can divert another surface's command refusal notifications
- where: packages/ui/src/components/Toast/Toast.stories.tsx:28 (InteractiveDemo)
- scenario: Mount the story in a workshop that already has a refusal-enabled toast region, then trigger a refused command in the host. The story mounts a newer global refusal subscriber by default. The explanation goes to the demo queue, potentially outside the relevant surface, instead of the host's queue.
- evidence: read
- severity: low
- size: line
- cause: isolated example enables global refusal routing
- confidence: sure

## Switch thumbs sit against the track border under the app's box-sizing reset
- where: packages/ui/src/components/Switch/Switch.module.css:14 (.track)
- scenario: Render the switch under the universal border-box rule in apps/draw/src/page.css. The one-pixel border leaves 26 by 14 pixels inside the track, but the thumb uses offsets sized for a 28 by 16 interior. Its bottom edge overlaps the bottom border, and its selected edge overlaps the end border.
- evidence: read
- severity: low
- size: line
- cause: implicit track box sizing
- confidence: sure

## A disabled link tab can still navigate
- where: packages/ui/src/components/Tabs/Tabs.tsx:163 (Tab)
- scenario: Render a navigation tab with both href and disabled, then activate it with the pointer or keyboard. The wrapper forwards href to React Aria and marks the tab aria-disabled without disabling its activation. The selection guard can reject the key but cannot prevent the link's navigation.
- evidence: read
- severity: medium
- size: function
- cause: selection guard leaves link activation enabled
- confidence: likely

## A curved tab list accepts vertical orientation but drops its vertical layout
- where: packages/ui/src/components/Tabs/Tabs.tsx:135 (TabList)
- scenario: Put the Vertical story's tab set under a curved Along. TabListAlong activates regardless of orientation, and its joined class suppresses the vertical list rules. Tabs still exposes vertical orientation to React Aria, so keyboard navigation uses Up and Down for tabs laid out on the same run as a horizontal list.
- evidence: read
- severity: low
- size: design
- cause: vertical orientation has no curved layout contract
- confidence: sure

## The selected marker leaves the rule when a tab spans a change of bend side
- where: packages/ui/src/components/Tabs/TabRule.tsx:58 (TabRule)
- scenario: Select a wide tab straddling the inflection of an S-shaped track. The rule switches its offset side at the inflection, but the marker uses the side at the tab center for its entire length. On the other side of the inflection, the marker floats a tab thickness away from the line it is meant to cover.
- evidence: read
- severity: low
- size: function
- cause: marker does not share the rule's bend segmentation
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

<!-- done: 7 findings, files read: 19 -->
