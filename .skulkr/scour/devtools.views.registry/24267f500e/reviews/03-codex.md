## Targetless history operations put their arguments in the targets column
- where: packages/devtools/src/views/HistoryTable.tsx:45 (StepDetail)
- scenario: Expand a recorded setSelection operation from packages/core/src/core/ops/select.ts, whose arguments do not match touchedIdsOf's node fields. The summary becomes the second grid item and is laid out in the auto-sized targets column, leaving the flexible arguments column empty.
- evidence: read
- severity: low
- fix:
- size: line
- cause: conditional grid item with implicit placement
- confidence: sure

## History can discard all initial records when its mount effect is replayed
- where: packages/devtools/src/views/HistoryView.tsx:52 (HistoryView)
- scenario: Open the History tab with captured edits while running the development extension panel under its StrictMode wrapper. The first effect starts a read and cleanup marks it dead. Its response advances the shared follower's cursor but the dead effect drops the records. The replayed effect reads from the advanced cursor, so the initial edits never appear.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cursor outlives the effect consuming its results
- confidence: sure

## The detail hides the parameters that distinguish action variants
- where: packages/devtools/src/views/RegistryEntryDetail.tsx:54 (Variants)
- scenario: Inspect the horizontal action variant modeled in packages/devtools/src/page/registry.test.ts. The page sends its label Horizontal and params { axis: 'x' }, but the inspector renders only the variant key and enabled/active state. The user cannot inspect the parameters for which that state was evaluated.
- evidence: read
- severity: low
- fix:
- size: function
- cause: variant detail renders state and key only
- confidence: sure

## A selected entry can remain hidden when its category moves into a group
- where: packages/devtools/src/views/RegistryBrowser.tsx:136 (RegistryBrowser)
- scenario: Keep an external selection while updating its category from top-level to a member of a newly supplied group. The category and leaf ids remain stable, so the render-time check skips opening the new group. The selected row disappears under the closed group while its detail stays selected.
- evidence: read
- severity: low
- fix:
- size: function
- cause: selection tracking omits ancestor identity
- confidence: sure

## An external selection made before data arrives is never scrolled into view
- where: packages/devtools/src/views/RegistryBrowser.tsx:153 (RegistryBrowser)
- scenario: Mount the browser with a selected action and load the categories asynchronously. When the data arrives, the browser opens the category, but the scroll effect already ran against an empty tree. A selected action below the fold remains out of view.
- evidence: read
- severity: low
- fix:
- size: line
- cause: scroll effect omits selected row availability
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
