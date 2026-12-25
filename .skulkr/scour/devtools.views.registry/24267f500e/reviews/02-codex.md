## Targetless history ops squeeze their arguments into the targets column
- where: packages/devtools/src/views/HistoryView.module.css:107 (op)
- scenario: Expand a step containing an op with no touched node IDs and a structured argument summary. StepDetail omits the targets cell, so grid auto-placement puts the summary in the second auto-sized column and leaves the flexible arguments column empty. The summary should occupy the arguments column regardless of whether targets exist.
- evidence: read
- severity: low
- fix: packages/devtools/src/views/HistoryTable.tsx
- size: line
- cause: conditional grid cell with implicit placement
- confidence: sure

## History drops its initial batch when React replays the subscription effect
- where: packages/devtools/src/views/HistoryView.tsx:53 (HistoryView)
- scenario: Open the History tab in a development StrictMode tree after editing the scene. The first effect starts a read, then cleanup marks that effect dead. Its response still advances the memoized follower's cursor. The replayed effect shares that follower and queues its read behind the first one, so it reads from the advanced cursor and never displays the initial batch.
- evidence: read
- severity: medium
- size: function
- cause: cursor lifetime exceeds the lifetime of the response consumer
- confidence: sure

## Moving the selected category to a new group hides its selected entry
- where: packages/devtools/src/views/RegistryBrowser.tsx:134 (RegistryBrowser)
- scenario: A live catalog refresh moves the selected category from one group to another closed group while retaining the category and entry IDs. The detail remains selected, but the new parent stays closed and the selected row disappears. The new group should open when the selected entry moves into it.
- evidence: read
- severity: low
- size: function
- cause: selection tracking omits the containing group
- confidence: sure

## A selection made before the data arrives never scrolls into view
- where: packages/devtools/src/views/RegistryBrowser.tsx:154 (RegistryBrowser)
- scenario: A host mounts with a preselected entry and loads the categories asynchronously. If that entry is far down the resulting list, the first effect finds no row, and the effect never reruns when the row appears because the pick IDs stay the same. The browser should scroll to the selected row once it can render it.
- evidence: read
- severity: low
- size: function
- cause: scroll effect tracks the pick but not its visibility
- confidence: sure

## The variant list hides the parameters used to compute each state
- where: packages/devtools/src/views/RegistryEntryDetail.tsx:57 (Variants)
- scenario: An action registers horizontal and vertical variants with different axis params and one is disabled. The full action detail shows each key and its state but drops the supplied label and params, so the inspector cannot show which invocation arguments produced the result.
- evidence: read
- severity: low
- size: function
- cause: variant rendering consumes only key and state
- confidence: sure

## Files read

packages/devtools/src/views/GestureRoute.stories.tsx
packages/devtools/src/views/GestureRoute.tsx
packages/devtools/src/views/HistoryTable.tsx
packages/devtools/src/views/HistoryView.module.css
packages/devtools/src/views/HistoryView.tsx
packages/devtools/src/views/NodeDetail.tsx
packages/devtools/src/views/RegistryBrowser.browser.module.css
packages/devtools/src/views/RegistryBrowser.module.css
packages/devtools/src/views/RegistryBrowser.tsx
packages/devtools/src/views/RegistryEntryDetail.tsx

<!-- done: 5 findings, files read: 10 -->
