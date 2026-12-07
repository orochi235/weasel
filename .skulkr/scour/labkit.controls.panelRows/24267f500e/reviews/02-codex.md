## Replacing the schema leaves old auto draft snapshots live
- where: packages/labkit/src/controls/panelAuto.ts:95 (draftPinning)
- scenario: Start drafting an auto number displayed as 10 with stored value 3. Replace the panel schema with one that keeps the same path as a pinned number and adds a different field. Draft 10 in the new schema. The old snapshot still matches, so the panel restores 3 and marks the new row auto instead of applying the new draft.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: draft snapshots outlive the schema shape that owns them
- confidence: sure

## A group write leaves superseded child draft snapshots live
- where: packages/labkit/src/controls/panelAuto.ts:88 (usePanelWrites)
- scenario: Draft an initially auto child that shows 10 over stored value 3, then reset its resettable group before committing the draft, for example from a pointer-driven editor. The group write deletes only the group key. A later draft of 10 on the child consumes the old snapshot and restores 3 from before the reset instead of applying the current edit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: settled subtree writes invalidate only the exact path
- confidence: sure

## Row reset can unpin a resolver whose auto toggle is blocked to prevent a crash
- where: packages/labkit/src/controls/rowAuto.ts:98 (useRowAuto)
- scenario: A starts auto and computes B + 1. B starts pinned and computes A + 1 when unpinned. Pin A, then unpin B. A's toggle is correctly withheld because unpinning it would form a cycle, but A's reset still sends AUTO. Resolving the panel's next render throws for the cycle. A resettable group containing A but outside B can trigger the same crash. Reset should respect the same restriction.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/labSource.ts
- size: function
- cause: reset bypasses the unpin cycle check
- confidence: sure

## Lifted fields silently lose their validation messages
- where: packages/labkit/src/controls/panelHeadings.tsx:33 (liftedControl)
- scenario: Mark an enum as a heading control and pass errors for its path. The body removes its ordinary row and the heading renders a bare control without the error. The same path also drops its changed marker. The panel should preserve the supplied field state when lifting the control.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelRows.tsx
- size: function
- cause: heading rendering drops row error state during promotion
- confidence: sure

## An unframed section ignores the panel's one-up packing
- where: packages/labkit/src/controls/panelNode.tsx:110 (groupRow)
- scenario: On a wide panel with pack="one-up", put two numeric fields in a named group drawn as a section. The surrounding list stacks numbers, but the Subpanel body uses its default two-column grid and puts those two numbers beside each other. The section should honor the panel's packing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: section branch discards the grid pack without supplying it to a body list
- confidence: sure

## A section label and a group path can control the same fold
- where: packages/labkit/src/controls/panelHeadings.tsx:69 (sectionKey)
- scenario: Mount a panel with a loose group keyed grid and a separate root section labeled grid, with controlled collapsed state. Toggling either heading reports grid and changes both folds. The headings should have independent fold state.
- evidence: read
- severity: low
- fix: packages/labkit/src/controls/panelNode.tsx, packages/labkit/src/controls/ControlPanel.tsx
- size: design
- cause: fold keys share an unescaped namespace for paths and labels
- confidence: sure

## Visibility and enablement conditions see stale pinned values for auto settings
- where: packages/labkit/src/controls/panelRows.tsx:73 (conditionsAt)
- scenario: Mode is stored as manual, but is auto and resolves to automatic. A second row with showIf checking mode for automatic stays hidden, even while the mode control and the instrument both use automatic. An enableIf or bar action activeIf reading the same setting likewise sees manual.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/labSource.ts, packages/labkit/src/controls/ControlRow.tsx
- size: function
- cause: panel predicates read raw config instead of the effective config
- confidence: sure

## A hidden group can still open from a bar
- where: packages/labkit/src/controls/panelNode.tsx:91 (barRow)
- scenario: Give a bar a visible button and a nested panel group whose showIf is false. The bar still offers the nested group's popover trigger, and opening it shows an empty body. The group should be absent until its condition passes.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlBar.tsx, packages/ui/src/components/PrefsBar/barNodes.tsx
- size: function
- cause: bar subgroup triggers bypass the panel's path predicates
- confidence: sure

## Show hidden controls does not apply to leaves inside a bar
- where: packages/labkit/src/controls/panelNode.tsx:78 (barRow)
- scenario: Render a panel with showHidden and a bar with one ordinary leaf and one leaf marked hidden. The hidden leaf can satisfy the panel's visibility predicate, but the bar's group walk drops it before it asks that predicate. The same hidden control is shown when moved outside the bar.
- evidence: read
- severity: low
- fix: packages/labkit/src/controls/ControlBar.tsx, packages/ui/src/components/PrefsBar/barNodes.tsx
- size: function
- cause: bar walker filters static hidden flags before the panel can apply its override
- confidence: sure

## Matching a section label removes a resettable group's reset button
- where: packages/labkit/src/controls/panelNode.tsx:158 (nodeRow)
- scenario: Declare a group with label Debug, section Debug, and resettable, then change one of its fields. The group correctly shares the section's heading, but the fragment branch drops the reset action and the section heading only supplies its lifted control. The shared heading should retain the declared reset button.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelRows.tsx
- size: function
- cause: heading deduplication drops the group's actions
- confidence: sure

## Unframed section groups discard their help text
- where: packages/labkit/src/controls/panelNode.tsx:112 (groupRow)
- scenario: Add describe("Only affects the preview") to a group drawn as a section. Its title and fields appear, but the documented help under the heading is missing. The framed branch renders the same description.
- evidence: read
- severity: low
- fix:
- size: line
- cause: section branch never renders the group description
- confidence: sure

## Promoting an auto field to a heading removes its auto control
- where: packages/labkit/src/controls/panelHeadings.tsx:33 (liftedControl)
- scenario: Lift a boolean with heading() and initial(AUTO). Editing the switch pins the field, but the header has no auto state or way to unpin it again. The same field in an ordinary row can toggle auto through its label.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelRows.tsx
- size: function
- cause: lifted control carries value and writes without the row's auto state and toggle
- confidence: sure

## An absent encoded auto value is replaced with a decoded default
- where: packages/labkit/src/controls/rowAuto.ts:21 (autoRowValue)
- scenario: Import an encoded auto boolean whose stored value is an array when on and undefined when off, with encoding.read checking whether a stored value exists. With no auto resolver or report, the effective stored value is absent. The normal row substitutes the decoded default false and feeds it to encoding.read, which sees a present value and checks the box. The row should pass undefined through the encoding and show it unchecked.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/labSource.ts
- size: function
- cause: auto fallback bypasses the encoded leaf's stored-value policy
- confidence: sure

## Files read

packages/labkit/src/controls/matrixTarget.ts
packages/labkit/src/controls/panelAuto.ts
packages/labkit/src/controls/panelHeadings.tsx
packages/labkit/src/controls/panelNode.tsx
packages/labkit/src/controls/panelPaths.ts
packages/labkit/src/controls/panelRows.tsx
packages/labkit/src/controls/rowAuto.ts
packages/labkit/src/controls/rows.tsx

<!-- done: 13 findings, files read: 8 -->
