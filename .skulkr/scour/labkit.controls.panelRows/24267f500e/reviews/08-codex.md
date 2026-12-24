## Resettable fragment groups lose their reset button
- where: packages/labkit/src/controls/panelNode.tsx:152 (mergedResets)
- scenario: A section contains a visible resettable fragment named differently from the section. The fragment's rows appear but its heading is elided by nodeRow, and mergedResets skips its reset. The group should retain a reset affordance for its changed values.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reset collection handles only name-based heading merges
- confidence: sure

## Resettable tab groups have no group reset
- where: packages/labkit/src/controls/panelRows.tsx:200 (controlTabs)
- scenario: Declare a resettable group as a tab and edit two values in it. The strip renders its name and fields but offers no reset for the group, since the tab path bypasses groupRow and mergedResets excludes tabs.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelNode.tsx
- size: function
- cause: tab rendering bypasses group actions
- confidence: sure

## A disabled cell in a partly enabled pair exposes a reset that does nothing
- where: packages/labkit/src/controls/panelNode.tsx:238 (pairedRow)
- scenario: Pair two fields, change the first from its default, then make its enableIf false while the second stays enabled. The first input is disabled, but its reset remains focusable and looks enabled. Activating it does nothing because the source's reset plan excludes disabled leaves.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cell enablement is missing from its reset
- confidence: sure

## Lifting a setting into a heading removes its individual reset
- where: packages/labkit/src/controls/panelHeadings.tsx:46 (liftedControl)
- scenario: Mark a boolean .heading() in a group without a group reset, then toggle it away from its default. An ordinary row offers a leaf reset, but the lifted version only renders the bare input and validation message.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the heading only forwards the value and edit callbacks
- confidence: sure

## Hidden separators can make an existing tab strip lose its selection
- where: packages/labkit/src/controls/panelPaths.ts:55 (tabRunKey)
- scenario: Put tabs A, B, C in order with a hidden field between A and B. Start with A hidden too and select C. Reveal A while the field stays hidden. All three now share the same strip, but its key changes from B to A and the remounted strip selects A instead of retaining C.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelRows.tsx
- size: function
- cause: key lookup and tab grouping disagree on hidden separators
- confidence: sure

## Two empty validation entries produce an invalid paired row
- where: packages/labkit/src/controls/rows.tsx:36 (pairError)
- scenario: Pass false or an empty string for both paths of a pair in the panel's errors map, such as after both fields pass validation. Either entry alone is treated as no error by PropertyRow. Together they become a fragment array containing a space and the pair is flagged invalid.
- evidence: read
- severity: low
- fix:
- size: line
- cause: aggregation includes entries that PropertyRow treats as absent
- confidence: sure

## Draft rollback survives a round trip through a different schema
- where: packages/labkit/src/controls/panelAuto.ts:56 (usePanelWrites)
- scenario: Draft a change on an initially auto field, then replace its schema with a different set of leaves before the draft settles. Return to the original schema without making an edit in between, update the stored field, and draft then cancel again. The old rollback entry prevents capturing the new stored value, so cancel restores the value from the first schema visit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: draft invalidation checks shape only when a write handler runs
- confidence: sure

## Pairing a field removes the ability to return it to auto
- where: packages/labkit/src/controls/panelPaths.ts:43 (pairableAt)
- scenario: Pair two compact number inputs, one declared with an auto resolver and a pinned initial value. After a manual edit, its paired cell provides only an input and a reset to the pinned default. There is no way to hand that field to its resolver from the panel, though the same field outside a pair has an auto toggle. The bar path preserves whole rows for this case.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelRows.tsx
- size: function
- cause: pair eligibility ignores whether the leaf needs auto controls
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
<!-- done: 8 findings, files read: 8 -->
