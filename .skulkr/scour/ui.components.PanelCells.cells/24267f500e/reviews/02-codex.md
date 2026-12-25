## Multi-kind intersection can write an alias to the wrong path
- where: packages/ui/src/components/PanelCells/model.ts:252 (effectiveSections)
- scenario: Two selected kinds expose an alias named `size` with identical number settings, one targeting `data.width` and the other `data.radius`. The intersection matches their alias keys and resolved leaf definitions, then hands the first kind's target path to the selection source for every record. Editing Size writes width on the radius-based node. The shared row needs a common target path or per-kind routing.
- evidence: read
- severity: medium
- size: line
- cause: intersection drops resolved target paths
- confidence: sure

## Root-level pairs can cross a section boundary
- where: packages/ui/src/components/PanelCells/model.ts:164 (flatten)
- scenario: Put a number leaf declaring a pair with a second number leaf at the root, with a named section between them in member order. Flattening collects both leaves into the same untitled run and pairs them. The same layout nested in a section keeps them separate because panelItems flushes at the intervening section.
- evidence: read
- severity: low
- size: function
- cause: root leaves pooled across section boundaries
- confidence: sure

## Fusing toggle flags drops each flag's disabled reason
- where: packages/ui/src/components/PanelCells/cells.tsx:170 (FlagBar)
- scenario: Pair two toggle booleans and disable just the second through `enableIf`, with its own `disabledReason`. The pair stays enabled overall, and the second segment receives only `disabled`. It loses its explanation and becomes unreachable from the keyboard, although the same field by itself stays focusable and explains the restriction. SegmentedBar accepts a reason per item.
- evidence: read
- severity: medium
- size: line
- cause: per-item disabled reason omitted
- confidence: sure

## Moving an object field into a heading removes its selection target
- where: packages/ui/src/components/PanelCells/ObjectLeaf.tsx:97 (ObjectLeaf)
- scenario: Mark a boolean field as the heading control of a named section inside an object. The row is removed and the heading wrapper carries no selection attributes. In the schema preview, focusing or pressing that control can resolve to the enclosing object instead of the field, and selecting the field externally leaves its control unmarked. A panel's top-level heading control preserves the leaf's selection attributes.
- evidence: read
- severity: medium
- size: line
- cause: lifted control wrapper omits field attributes
- confidence: sure

## Object bars lose selection marks for flags after the first
- where: packages/ui/src/components/PanelCells/ObjectLeaf.tsx:80 (ObjectLeaf)
- scenario: Place a paired Bold and Italic run in an object's bar section, then select Italic by its schema path in the preview. The bar cell uses just the run's first path, and barAttrs checks selection against only that path. The shared control receives no selection mark for Italic despite drawing it.
- evidence: read
- severity: low
- size: function
- cause: fused cell discards member paths before marking
- confidence: sure

## A shared action is pressed when only one kind's active condition holds
- where: packages/ui/src/components/PanelCells/conditions.ts:63 (conditionedSections)
- scenario: Two selected kinds expose the same action at the same key. One schema declares it active while `data.armed` is true, the other while `data.busy` is true. Both records are armed and neither is busy. The action survives the intersection because activeIf is excluded from sameMeaning, and the union of active keys draws it pressed. The panel's all-record rule should account for both declarations.
- evidence: read
- severity: medium
- size: function
- cause: per-schema active keys are unioned
- confidence: sure

## Resettable sections inside an object offer no section reset
- where: packages/ui/src/components/PanelCells/ObjectLeaf.tsx:100 (ObjectLeaf)
- scenario: Set `resettable: true` on a named section containing two editable numbers inside an object leaf. After changing both values, the panel heading contains its title and any lifted heading control, with no reset for the section. Moving that same section outside the object gives it a heading reset through the panel's section renderer.
- evidence: read
- severity: medium
- size: design
- cause: object section rendering omits reset handling
- confidence: sure

## Long unbroken row labels overlap the controls
- where: packages/ui/src/components/PanelCells/PanelCells.module.css:45 (.rowLabel)
- scenario: Use a localized label such as `Hintergrundfarbe` on a normal labeled text field. The label column is fixed at 64px. The single word can exceed the column and gap, and the label has no word-breaking or clipping behavior, so text extends into the controls column instead of staying readable in its own column.
- evidence: read
- severity: low
- size: line
- cause: fixed label track lacks wrapping for long words
- confidence: likely

## Files read

packages/ui/src/components/PanelCells/LabeledRow.tsx
packages/ui/src/components/PanelCells/ObjectLeaf.tsx
packages/ui/src/components/PanelCells/PanelCells.module.css
packages/ui/src/components/PanelCells/cells.tsx
packages/ui/src/components/PanelCells/conditions.ts
packages/ui/src/components/PanelCells/index.ts
packages/ui/src/components/PanelCells/model.ts

<!-- done: 8 findings, files read: 7 -->
