## Multi-kind panels can write a shared alias value to the wrong property
- where: packages/ui/src/components/PanelCells/model.ts:254 (effectiveSections)
- scenario: Two kinds declare the same toolbar alias key, one targeting data.fill and the other data.stroke, with identical paint leaf definitions. The intersection keeps the alias because its row key and leaf definition match. The resulting cell uses the first kind's data.fill path for both records. The panel should exclude this incompatible alias from the intersection.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: alias target omitted from intersection
- confidence: sure

## Paired toggles can edit a readout object
- where: packages/ui/src/components/PanelCells/cells.tsx:89 (isFlagCell)
- scenario: A schema puts two paired toggle booleans under a readout object. The field context inherits readout into ctx.pref, but flag detection and FlagBar use the original child schema. The fused bar therefore offers writes that the same fields drawn as ordinary controls would refuse.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flag rendering uses the raw child schema
- confidence: sure

## Canceling a flag sweep replaces mixed values with false
- where: packages/ui/src/components/PanelCells/cells.tsx:177 (FlagBar)
- scenario: Select one underlined and one plain text node. Sweep across the mixed Underline segment so both become underlined, then cancel. SegmentedBar's multiple selection restores the initial set of on keys, which excluded Underline. FlagBar interprets its removal as a write of false to both nodes. Cancel should restore each node's original value.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/segmentSweep.tsx
- size: design
- cause: sweep rollback stores only aggregate on keys
- confidence: sure

## Paired flag segments lose their individual disabled explanations
- where: packages/ui/src/components/PanelCells/cells.tsx:165 (FlagBar)
- scenario: Pair Bold and Italic, give Bold an enableIf and a disabledReason, and select a record for which only Bold is disabled. prefFieldProps returns the reason, but the segment receives only disabled. The bar supports disabledReason per item, so the fused Bold segment should retain the focusable explanation available on a standalone control.
- evidence: read
- severity: low
- fix:
- size: line
- cause: disabledReason omitted from segment props
- confidence: sure

## An object bar marks a visible flag group hidden when its first flag is hidden
- where: packages/ui/src/components/PanelCells/ObjectLeaf.tsx:80 (ObjectLeaf)
- scenario: Enable the inspector's hidden marks and draw two paired flags in an object's bar, with showIf failing only for the first flag. The fused cell includes both flags, but barAttrs computes the hidden mark from the first flag's path. The cell should be marked hidden only if both flags are hidden, as a section bar and an object row already do.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bar conversion discards aggregated hidden state
- confidence: sure

## Top-level leaves can pair across an intervening section
- where: packages/ui/src/components/PanelCells/model.ts:168 (flatten)
- scenario: Declare data.x paired with data.y and place a visible section between them in the root members. The untitled section collects the two leaves into a single run and pairs them. A visible section ends a run for the same declarations inside a nested section. The root should also honor the pairing boundary.
- evidence: read
- severity: low
- fix:
- size: function
- cause: root leaves collected before pairing
- confidence: sure

## One kind's active condition can light a shared action whose other kind disagrees
- where: packages/ui/src/components/PanelCells/conditions.ts:63 (conditionedSections)
- scenario: Two selected kinds expose the same registered action at the same key. One kind uses activeIf on data.snap and the other uses activeIf on data.grid. Both selected records have snap on and grid off. The first schema adds the action to active, and the second leaves it there. The shared action appears active although the second kind's condition fails.
- evidence: read
- severity: low
- fix:
- size: function
- cause: active paths unioned across schemas
- confidence: sure

## Lifted object heading controls lose their field's selection and hidden marks
- where: packages/ui/src/components/PanelCells/ObjectLeaf.tsx:97 (ObjectLeaf)
- scenario: Give a section inside an object a boolean heading field, then select that field in the panel editor. panelMarkedPaths resolves to the field's own path, but the heading span has no selection attributes and the field has been removed from the rows that would carry them. With hidden marks enabled, a failed showIf on that field also leaves the lifted control without its hidden mark.
- evidence: read
- severity: low
- fix:
- size: function
- cause: heading placement drops row marks
- confidence: sure

## A kind's condition reads other kinds' records with its own defaults
- where: packages/ui/src/components/PanelCells/conditions.ts:60 (conditionedSections)
- scenario: Two kinds share a Radius field with enableIf on data.editable. Both have absentIsDefault on Editable, with defaults true and false respectively. The first record omits Editable and the second stores true explicitly. Editable reads as true for both records under their respective schemas, but Radius is disabled because the second kind's judge applies its false default to the first record. Each condition read needs the schema of the record it reads.
- evidence: read
- severity: medium
- fix: packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx
- size: design
- cause: schema and record selection crossed independently
- confidence: sure

## Files read

packages/ui/src/components/PanelCells/LabeledRow.tsx
packages/ui/src/components/PanelCells/ObjectLeaf.tsx
packages/ui/src/components/PanelCells/PanelCells.module.css
packages/ui/src/components/PanelCells/cells.tsx
packages/ui/src/components/PanelCells/conditions.ts
packages/ui/src/components/PanelCells/index.ts
packages/ui/src/components/PanelCells/model.ts
<!-- done: 9 findings, files read: 7 -->
