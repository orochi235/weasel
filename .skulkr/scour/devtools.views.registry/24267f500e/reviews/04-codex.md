## Targetless history operations put their arguments in the intrinsic-width target column
- where: packages/devtools/src/views/HistoryTable.tsx:45 (StepDetail)
- scenario: Expand a history operation with no targets → the target cell is omitted, so CSS auto-placement puts ValueView in the second auto-width column and leaves the flexible third column empty. The arguments should occupy the flexible column so their content can use the available width and align with targeted operations.
- evidence: read
- severity: low
- fix: packages/devtools/src/views/HistoryView.module.css
- size: line
- cause: conditional grid cell shifts auto-placement
- confidence: sure

## Effect replay consumes the initial history backlog without displaying it
- where: packages/devtools/src/views/HistoryView.tsx:52 (HistoryView)
- scenario: Mount the History tab for a canvas with retained edits under React StrictMode → the first effect starts a read and cleanup marks it dead. The memoized follower advances its cursor when that read resolves, but the dead effect discards the response. The replayed effect's queued read starts at the advanced cursor, so the existing edits are missing from the tab.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cursor survives discarded effect reads
- confidence: sure

## The route gallery omits the pressed-button modifier
- where: packages/devtools/src/views/GestureRoute.stories.tsx:114 (AllPermutations)
- scenario: Browse the gallery advertised as showing every route shape to see how a hover restricted to a pressed pointer button appears → there is no hover route with either +held or ?held, so the gallery never exercises the distinct held badge that GestureRoute renders.
- evidence: read
- severity: low
- fix:
- size: line
- cause: held axis absent from gallery data
- confidence: sure

## A selected registry row that appears later is never scrolled into view
- where: packages/devtools/src/views/RegistryBrowser.tsx:153 (RegistryBrowser)
- scenario: A host mounts the browser with a restored selection and loads its categories asynchronously → the effect first runs against an empty tree. When the category arrives, it opens but the scroll effect does not rerun, leaving a restored pick near the bottom of a long list out of view. The same failure occurs when an external pick arrives under a filter that hides it and the user then clears the filter.
- evidence: read
- severity: low
- fix:
- size: function
- cause: scroll depends on pick identity alone
- confidence: sure

## Action variant details hide the parameters that distinguish variants
- where: packages/devtools/src/views/RegistryEntryDetail.tsx:50 (Variants)
- scenario: Inspect the built-in flip action → the variant list shows x and y and their enablement, but omits the supplied Flip Horizontal and Flip Vertical labels and the serialized axis parameters. A user inspecting a registered action should be able to see what each variant invokes directly in the variant detail, including for actions whose variant keys are opaque.
- evidence: read
- severity: low
- fix:
- size: function
- cause: variant renderer consumes only key and state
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
