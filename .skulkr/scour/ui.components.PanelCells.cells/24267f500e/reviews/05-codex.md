## Paired toggles can edit a read-only object
- where: packages/ui/src/components/PanelCells/cells.tsx:88 (isFlagCell)
- scenario: Declare a readout object with two paired toggle fields. The object field context inherits readout into each ctx.pref, but fusion checks the original child leaf and FlagBar also builds its props from that original leaf. Clicking the fused controls writes the parent object, although the same fields drawn individually are read-only.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flag fusion bypasses the effective field schema
- confidence: sure

## Multi-kind intersection retains aliases that edit different paths
- where: packages/ui/src/components/PanelCells/model.ts:251 (effectiveSections)
- scenario: Two kinds expose an alias called opacity, pointing to data.fillOpacity on one kind and data.strokeOpacity on the other, with identical number definitions. Their resolved leaves match by alias key and definition, so selection uses the first kind's storage path on both kinds. The alias should fall out of the intersection unless the storage path also agrees.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: resolved alias target absent from intersection identity
- confidence: sure

## Conditions miss defaults shown by nested object fields
- where: packages/ui/src/components/PanelCells/conditions.ts:18 (selectionJudge)
- scenario: A node holds an object with its weight field omitted, and weight declares default 1 and absentIsDefault true, as in the SelectionPanel absence coverage. The object control shows 1. A showIf comparing that same field to 1 fails because prefLeafAt does not resolve fields inside object leaves, so the condition receives undefined.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: default lookup only resolves top-level leaves
- confidence: sure

## Fused flags drop individual disabled reasons
- where: packages/ui/src/components/PanelCells/cells.tsx:165 (FlagBar)
- scenario: Pair two toggles and disable one through enableIf with a disabledReason. The other toggle keeps the row enabled, and the disabled segment has no explanation. prefFieldProps supplies the reason and SegmentedBar accepts it per item, but FlagBar forwards only the disabled state.
- evidence: read
- severity: low
- fix:
- size: line
- cause: segment mapping omits disabledReason
- confidence: sure

## A fused object bar loses selection marks for its later flags
- where: packages/ui/src/components/PanelCells/ObjectLeaf.tsx:80 (ObjectLeaf)
- scenario: In an object section drawn as a bar, pair two toggles and select the second field by its schema path. The fused bar node carries only the first field's key, so selectionAttrs never sees the second field and the selected control has no selection mark.
- evidence: read
- severity: low
- fix: packages/ui/src/components/PrefsBar/barNodes.tsx
- size: function
- cause: fused cell mapping discards its drawn paths
- confidence: sure

## Files read

packages/ui/src/components/PanelCells/LabeledRow.tsx
packages/ui/src/components/PanelCells/ObjectLeaf.tsx
packages/ui/src/components/PanelCells/PanelCells.module.css
packages/ui/src/components/PanelCells/cells.tsx
packages/ui/src/components/PanelCells/conditions.ts
packages/ui/src/components/PanelCells/index.ts
packages/ui/src/components/PanelCells/model.ts

<!-- done: 5 findings, files read: 7 -->
