## Passing through a slider's starting value ends its auto draft
- where: packages/labkit/src/controls/panelAuto.ts:96 (usePanelWrites)
- scenario: Drag an auto number showing 50 to 60, back through 50, then to 40 before canceling. The intermediate 50 is treated as a cancellation and deletes the original snapshot. The next draft can capture 50 as its start and replace the snapshot of the original auto edit, so its outcome depends on intermediate values. Even before canceling, the live draft at 50 restores the stored value and reactivates the resolver while the edit is still in progress.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlPanel.tsx, packages/labkit/src/controls/fields.tsx
- size: design
- cause: cancellation inferred from draft value equality
- confidence: sure

## Pair detection executes an encoded control's reader without its siblings
- where: packages/labkit/src/controls/panelPaths.ts:48 (pairableAt)
- scenario: Pass a schema imported from prefs with an encoded toggle whose reader requires the containing object, such as an encoding that destructures the sibling settings. The panel calls the reader with undefined siblings during pair detection before rendering the actual toggle with its real siblings. This can throw even for a leaf with no pair declaration.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: constructing fields to test row eligibility
- confidence: sure

## Hiding the first tab resets the selection of a still-visible tab
- where: packages/labkit/src/controls/panelRows.tsx:122 (panelRows)
- scenario: A strip has tabs A, B and C. Pick C, then change a setting that hides A while B and C remain visible. Using the first visible tab as the strip's React key remounts GroupTabs, which picks B and discards C's mounted editor state.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tab strip identity depends on visibility
- confidence: sure

## Matching a section title hides a group's reset button
- where: packages/labkit/src/controls/panelNode.tsx:158 (nodeRow)
- scenario: Declare a group labeled “Grid”, mark it resettable, and place it under a section also labeled “Grid”. The panel removes the redundant heading by drawing only the group's body. The section heading receives only its own lifted control, so the only heading shown has no reset button for the group.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelRows.tsx
- size: function
- cause: skipping the group frame also drops its actions
- confidence: sure

## A root section and a group can share a fold key
- where: packages/labkit/src/controls/panelHeadings.tsx:70 (sectionKey)
- scenario: Give a root section the label “Grid” and place a separately titled group under the schema key “Grid”. In a panel with controlled folds, both read collapsed.Grid and both report “Grid” through onCollapse. Folding one folds both. They also get duplicate React keys when they are siblings.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlPanel.tsx, packages/labkit/src/controls/panelRows.tsx, packages/labkit/src/controls/panelNode.tsx
- size: design
- cause: section labels share a key namespace with schema paths
- confidence: sure

## Reordering schema fields resets the panel's auto pins
- where: packages/labkit/src/controls/panelAuto.ts:19 (schemaShape)
- scenario: In an uncontrolled panel, pin an initially auto width, then supply a schema with the same leaves and auto defaults in a different display order. The ordered path strings differ and the panel restores the initial auto set, overriding the user’s pin even though no leaf or auto default changed.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: order-sensitive key for a set of paths
- confidence: sure

## Draft snapshots survive replacing the panel's schema
- where: packages/labkit/src/controls/panelAuto.ts:63 (usePanelWrites)
- scenario: A custom live editor drafts an initially auto value, and its owner swaps schemas before the editor settles. The panel resets its auto path set but keeps the draft snapshot. A later edit at the same path can write a value equal to the former schema's starting display and restore the former schema's stored value. Removed paths also retain their snapshots for the life of the panel.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: draft snapshots lack schema lifecycle invalidation
- confidence: sure

## Row reset bypasses the auto resolver cycle check
- where: packages/labkit/src/controls/rowAuto.ts:123 (rowReset)
- scenario: Two top-level values have auto resolvers that read one another. A starts auto and B starts pinned. Pin A, then unpin B. The row correctly suppresses A's auto toggle because it would close a cycle, but its enabled reset writes AUTO for A anyway. The next render resolves both and throws.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/labSource.ts
- size: function
- cause: reset eligibility ignores resolver safety
- confidence: sure

## A group's description disappears when it is rendered as a section
- where: packages/labkit/src/controls/panelNode.tsx:113 (groupRow)
- scenario: Give a named group help text with describe() and render it as a section. The framed group passes description to PropertyGroup, but the section branch omits the text entirely despite describe() documenting that the ControlPanel draws it under the heading.
- evidence: read
- severity: low
- fix:
- size: line
- cause: section branch drops the group description
- confidence: sure

## A lifted heading control cannot return to auto
- where: packages/labkit/src/controls/panelHeadings.tsx:33 (liftedControl)
- scenario: Put an initially auto boolean in a heading using .heading(). Editing the switch pins it, just like editing it in a regular row. Lifting removes the regular row and its auto toggle and reset, so the user has no control at the heading to unpin that setting again.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelRows.tsx
- size: function
- cause: heading replaces the stateful row with a bare control
- confidence: sure

## Section-style groups ignore one-up packing
- where: packages/labkit/src/controls/panelNode.tsx:110 (groupRow)
- scenario: Render a wide one-up panel with two ordinary numeric children in a group drawn as a section. Its Subpanel receives neither a packing prop nor a packed PropertyList for its children. The Subpanel's two-column grid puts both numbers on the same line, even though one-up puts each non-color control on its own line.
- evidence: read
- severity: low
- fix:
- size: line
- cause: section body bypasses the packed list
- confidence: sure

## Conditions read an auto setting's stale pinned value
- where: packages/labkit/src/controls/panelRows.tsx:73 (conditionsAt)
- scenario: A mode holds “basic” in storage but resolves to “advanced” while auto. A sibling with showIf { path: 'mode', is: 'advanced' } remains hidden even while the mode control displays “advanced”. The same mismatch affects enableIf and an action's activeIf.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/labSource.ts
- size: function
- cause: conditions evaluate stored values instead of effective values
- confidence: sure

## Auto rows can pass a decoded default into an encoding reader as stored data
- where: packages/labkit/src/controls/rowAuto.ts:21 (autoRowValue)
- scenario: Import a boolean with an encoding that reads false for an absent value and true when a stored value is present. Set its schema default to false and have it start auto with no report or resolver. The row injects the boolean default false as if it were the stored value. The encoding treats false as present and shows true. The same control when pinned and absent correctly passes undefined to the reader.
- evidence: read
- severity: low
- fix: packages/labkit/src/controls/labSource.ts
- size: function
- cause: using a display default as encoded storage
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
