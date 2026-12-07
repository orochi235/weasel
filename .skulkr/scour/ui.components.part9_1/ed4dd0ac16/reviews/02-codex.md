## An empty conditional Switch label suppresses its enclosing Field name
- where: packages/ui/src/components/Switch/Switch.tsx:67 (Switch)
- scenario: Put `<Switch>{showInnerLabel && 'Wi-Fi'}</Switch>` in a Field labeled Wi-Fi and set `showInnerLabel` to false. React renders no label text, but Switch tells the field it has its own label. The input loses the field's accessible name and the field label loses its control target. The field should supply the label while the child renders empty.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: undefined check treats empty React nodes as a label
- confidence: sure

## An uncontrolled tab stays selected after the last eligible tab is disabled
- where: packages/ui/src/components/Tabs/Tabs.tsx:94 (KeepChosen)
- scenario: Open a one-tab uncontrolled Tabs and then set that Tab's `disabled` prop to true. The key is still present but held, and `freeKeyFrom` returns null, so KeepChosen leaves the disabled tab selected with its panel active. Uncontrolled selection should clear when no eligible tab remains.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: invalid selection is replaced only when another eligible key exists
- confidence: sure

## Controlled Tabs repeats a disabled-selection warning for a previously warned key
- where: packages/ui/src/components/Tabs/Tabs.tsx:102 (WarnHeldShown)
- scenario: Drive selectedKey through disabled tabs A, B, then A again. The documented once-per-key warning prints for A twice because B replaces the only remembered key.
- evidence: read
- severity: low
- fix:
- size: line
- cause: warning cache stores only the most recent key
- confidence: sure

## Horizontal tabs nested in a vertical tab panel inherit vertical styling
- where: packages/ui/src/components/Tabs/Tabs.module.css:23 (vertical list styles)
- scenario: Place a horizontal Tabs inside the active TabPanel of a vertical Tabs. The outer vertical descendant selectors turn the inner list into a column, put its border and selected marker on the inline edge, and clip the bevel as if its panel were beside it. The inner set should follow its own horizontal orientation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: orientation selectors match across nested tab sets
- confidence: sure

## A vertical curved tab list draws a straight border in addition to its curved rule
- where: packages/ui/src/components/Tabs/Tabs.module.css:23 (vertical list styles)
- scenario: Put `<Tabs orientation="vertical">` inside a curved Along. TabListAlong renders its SVG rule and uses the joined list class, but the vertical selector still adds padding and a full-height inline-end border. The joined list should draw only the rule following the curve.
- evidence: read
- severity: low
- fix:
- size: line
- cause: joined list clears only the horizontal border
- confidence: sure

## The Interactive toast story keeps sticky notifications when reopened
- where: packages/ui/src/components/Toast/Toast.stories.tsx:14 (Interactive)
- scenario: Add the sticky danger toast, navigate away from the story, then return. The same module-level queue is rendered again and still holds the toast. A fresh story mount should start with an empty queue.
- evidence: read
- severity: low
- fix:
- size: function
- cause: story queue outlives the story instance
- confidence: sure

## Long unbroken toast text overflows the notification
- where: packages/ui/src/components/Toast/Toast.module.css:49 (toast content)
- scenario: Show an export error whose description includes a long filename or URL without break opportunities. The content can shrink to fit the 420px stack, but the text has no rule allowing it to break and can paint outside the toast or through the dismiss control. It should wrap inside the content column.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: shrinking flex column has no overflow wrapping
- confidence: sure

## A short viewport can leave toast dismiss controls out of reach
- where: packages/ui/src/components/Toast/Toast.module.css:1 (toast region)
- scenario: Open several sticky notifications in a short viewport or small portal container. The region grows to the full height of the stack, extending above a bottom anchor or below a top anchor. It has no height limit or internal scrolling, so the offscreen dismiss buttons cannot all be reached by pointer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: anchored stack does not constrain its block size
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

<!-- done: 8 findings, files read: 21 -->
