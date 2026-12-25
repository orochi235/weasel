## Paired toggle fields remain editable inside a readout object
- where: packages/ui/src/components/PanelCells/cells.tsx:89 (isFlagCell)
- scenario: A readout object has paired boolean toggle children. The field context inherits readout from the object, but the fusion check reads the original child schema and builds an interactive FlagBar. An ordinary unpaired field honors the inherited readout. Paired fields should also display their values without accepting edits.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/objectField.tsx
- size: line
- cause: flag fusion ignores the effective field schema
- confidence: sure

## Soloing a flag leaves mixed siblings on in part of the selection
- where: packages/ui/src/components/PanelCells/cells.tsx:180 (FlagBar)
- scenario: Select two records with different Underline settings and Alt-click Strikethrough in their paired flag bar. Underline is missing from both the old on-list and the solo result, so the write loop never turns it off on the record that had it enabled. Solo should turn every other editable flag off on both records.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Segmented/SegmentedBar.tsx
- size: function
- cause: binary membership diff loses mixed-to-off edits
- confidence: sure

## A shared alias can edit the wrong property on another selected kind
- where: packages/ui/src/components/PanelCells/model.ts:252 (effectiveSections)
- scenario: Two kinds declare the same alias key, one targeting data.fill and the other data.stroke, with identical target leaf schemas. The intersection keeps the first alias because the row key, leaf kind, and leaf meaning match. The returned row reads and writes data.fill for both records, even though the second kind maps that row to data.stroke. The shared row should be excluded when its resolved paths differ.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/model.ts
- size: line
- cause: intersection compares alias identity without comparing its resolved path
- confidence: sure

## One kind can make a shared action look active for the whole selection
- where: packages/ui/src/components/PanelCells/conditions.ts:63 (conditionedSections)
- scenario: Two kinds share an action with the same key. One uses an activeIf condition that passes for both records, while the other's condition fails for one record. Model intersection ignores activeIf as presentation metadata, but the union of active paths still presents the retained action as active for the whole selection. Its active state should require the conditions across the selection to agree.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/conditions.ts
- size: function
- cause: active paths unioned across schemas
- confidence: sure

## Object fields lose their hidden mark when lifted into a section heading
- where: packages/ui/src/components/PanelCells/ObjectLeaf.tsx:97 (ObjectLeaf)
- scenario: With hidden fields exposed, a named object subsection has a heading toggle whose showIf is false. Its normal field row would use the rendered cell's hidden state to show a badge and hidden attributes. Lifting the same toggle into the title drops that state, so it looks like a normally visible field.
- evidence: read
- severity: low
- fix: packages/ui/src/components/PanelCells/ObjectLeaf.tsx
- size: function
- cause: heading wrapper discards rendered cell metadata
- confidence: sure

## A section between root leaves fails to break their pair
- where: packages/ui/src/components/PanelCells/model.ts:168 (flatten)
- scenario: A root schema declares data.x, then a named section, then data.y, with x declaring y as its pair partner. Nested sections end a run of neighboring fields, but the root collects all loose leaves before pairing, so the panel draws these non-neighbors as a single row. Root leaves can still appear in the leading untitled section while preserving the pairing boundaries in their original order.
- evidence: read
- severity: low
- fix: packages/ui/src/components/PanelCells/model.ts
- size: function
- cause: root collection discards section boundaries before pairing
- confidence: sure

## Files read

packages/ui/src/components/PanelCells/LabeledRow.tsx
packages/ui/src/components/PanelCells/ObjectLeaf.tsx
packages/ui/src/components/PanelCells/PanelCells.module.css
packages/ui/src/components/PanelCells/cells.tsx
packages/ui/src/components/PanelCells/conditions.ts
packages/ui/src/components/PanelCells/index.ts
packages/ui/src/components/PanelCells/model.ts
<!-- done: 6 findings, files read: 7 -->
