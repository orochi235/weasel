## A toast action can execute twice while its dismissal waits for a view transition
- where: packages/ui/src/components/Toast/Toast.tsx:63 (ToastItem)
- scenario: A focused Undo button receives two activations before the next view-transition update runs, for example during a delayed transition capture. Each handler schedules a close and immediately runs Undo, so the second activation can undo an unrelated change. The first activation should consume the action.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Toast/Toast.tsx
- size: function
- cause: action is reusable until asynchronous removal
- confidence: likely

## The interactive toast story silently ignores its queue argument
- where: packages/ui/src/components/Toast/Toast.stories.tsx:28 (InteractiveDemo)
- scenario: A caller supplies a prepopulated queue through the interactive story's typed args. Its toasts never render because both the buttons and region always use the private queue. The story accepts the queue in its args and should use it or exclude it from the story's args type.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Toast/Toast.stories.tsx
- size: line
- cause: explicit queue overrides supplied args
- confidence: sure

## An active tab marker crosses to the wrong edge of an S-shaped track
- where: packages/ui/src/components/Tabs/TabRule.tsx:59 (TabRule)
- scenario: A normal-width selected tab spans the inflection of an S-shaped track. The base rule switches sides inside its footprint, while the marker takes the side at the tab center for the entire span. On the far side of the inflection the highlighted line floats away from the base rule it should cover.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tabs/TabRule.tsx
- size: function
- cause: marker ignores bend-side changes within its span
- confidence: sure

## Numeric and string tab IDs share a curved placement slot
- where: packages/ui/src/components/Tabs/Tabs.tsx:161 (Tab)
- scenario: An Along tab set combines numeric record ID 1 and string record ID "1". Both are permitted React Aria keys and both are passed to the run slot channel as "1", so that channel cannot give the tabs independent places or identify which one supplies the selected marker.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Tabs/TabListAlong.tsx
- size: function
- cause: lossy key conversion at the slot boundary
- confidence: sure

## A long-lived controlled tab set retains all previously warned keys
- where: packages/ui/src/components/Tabs/Tabs.tsx:118 (WarnHeldShown)
- scenario: A document browser reuses one controlled tab set as documents load, each time selecting the current document's disabled tab until it becomes available. Each distinct document key is kept even after its tab leaves the collection, so retained memory grows with documents visited over the life of the mounted browser.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Tabs/Tabs.tsx
- size: function
- cause: warning set never evicts vanished keys
- confidence: sure

## A global border-box reset makes the switch thumb overlap its track border
- where: packages/ui/src/components/Switch/Switch.module.css:14 (.track)
- scenario: An app uses the common universal border-box reset. The 16px track's two borders leave 14px inside, but the 14px thumb starts 1px down. Its bottom overlaps the border, and the selected thumb does the same at the inline end, losing the symmetric inset it has under content-box.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Switch/Switch.module.css
- size: line
- cause: track dimensions depend on inherited reset conventions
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

<!-- done: 6 findings, files read: 19 -->
