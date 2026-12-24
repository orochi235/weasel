## A whole-object write can store a field above its sibling-dependent maximum

- where: packages/ui/src/components/PanelCells/nodeBounds.ts:90 (objectAt)
- scenario: Use the width and height schema in SelectionPanel/commitLeaf.test.ts, where height's maximum reads width, and give width a static maximum of 100. Write both width and height as 200. Width clamps to 100, but height still reads the original candidate width of 200 and stores 200. The stored height should be capped by the stored width.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: Bound evaluators read the original candidate throughout the write.
- confidence: sure

## Resetting an alias row uses the target row's reset schema

- where: packages/ui/src/components/PanelCells/panelCells.ts:135 (panelResets)
- scenario: Draw an enabled alias with a different default from the native leaf at the same path. With the value at the native default, the alias row offers no reset even though its own default differs. With the value away from both defaults, its reset writes the native default. The row should reset through the same alias schema it edits through.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/panelSource.ts
- size: function
- cause: Reset paths discard the row's alias key before schema lookup.
- confidence: sure

## A section reset can leave a field below its newly reset minimum

- where: packages/ui/src/components/PanelCells/panelCells.ts:136 (panelResets)
- scenario: Put Width and Minimum Width in one resettable section. Width has default 10 and reads Minimum Width as its dynamic minimum, as in the dependent reset test in SelectionPanel/commitLeaf.test.ts. Give Minimum Width a default of 0 and start at Width 30 and Minimum Width 30. The section reset filters Width out because its default currently clamps to 30. The reset writes Minimum Width 0 and leaves Width at 30, although resetting the section should bring Width to 10 in the same undo step.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Reset eligibility projects each write against the pre-reset values of the other leaves.
- confidence: sure

## A wholly hidden tab with a section reset draws two hidden badges

- where: packages/ui/src/components/PanelCells/panelSections.tsx:197 (rowsSection)
- scenario: Show hidden fields in a named resettable tab whose only field fails its showIf. The reset makes control truthy, so rowsSection renders a heading with a HiddenBadge. The tab placement also prepends a HiddenBadge to the panel for the same hidden state. The tab should show one badge for the whole panel.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Tab placement and the heading with a reset both mark the same hidden section.
- confidence: sure

## Selecting a field omitted by a custom renderer resolves to an element that never mounts

- where: packages/ui/src/components/PanelCells/selection.tsx:168 (panelMarkedPaths)
- scenario: Supply a supported custom renderer that returns null for one leaf and select that leaf by path while another row remains visible. panelMarkedPaths includes the omitted leaf as the lead, but panelSections removes its empty row. The selection never gains a mark or a scroll target. A path with no drawn row should be omitted so it cannot take the lead from a visible selection.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/panelSections.tsx
- size: design
- cause: Selection resolves against declared rows before renderer opt-outs.
- confidence: sure

## Files read

packages/ui/src/components/PanelCells/nodeBounds.ts
packages/ui/src/components/PanelCells/objectField.tsx
packages/ui/src/components/PanelCells/objectFieldRows.tsx
packages/ui/src/components/PanelCells/panelCells.ts
packages/ui/src/components/PanelCells/panelSections.tsx
packages/ui/src/components/PanelCells/panelSource.ts
packages/ui/src/components/PanelCells/renderContext.ts
packages/ui/src/components/PanelCells/renderLeaf.tsx
packages/ui/src/components/PanelCells/sameMeaning.ts
packages/ui/src/components/PanelCells/selection.tsx
<!-- done: 5 findings, files read: 10 -->
