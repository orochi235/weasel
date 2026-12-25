## An alias shared by two kinds can edit the wrong property
- where: packages/ui/src/components/PanelCells/model.ts:252 (effectiveSections)
- scenario: Two kinds expose a quick alias at the same key, one to data.width and the other to data.height, with identical numeric leaf definitions. Selecting both retains the first kind's alias and reads and writes data.width on both records. The intersection should exclude the alias because its resolved targets differ.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: intersection compares alias row keys and leaf definitions without comparing target paths
- confidence: sure

## Paired toggles turn a read-only object into an editable control
- where: packages/ui/src/components/PanelCells/cells.tsx:90 (isFlagCell)
- scenario: Mark an object readout and give it two paired toggle fields. objectFieldContext propagates readout to ctx.pref, but flag detection and FlagBar use the original child definition. Clicking a segment invokes the edit setter even though the same field rendered alone uses the inherited readout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flag rendering bypasses the effective field schema
- confidence: sure

## Lifted object heading controls lose their field marks
- where: packages/ui/src/components/PanelCells/ObjectLeaf.tsx:97 (ObjectLeaf)
- scenario: An object section's heading toggle has a false showIf while the panel keeps hidden fields for inspection. The toggle lifts out of its row into an unmarked span and appears unconditionally visible. The same path also drops the selection attributes when this is the selected field.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: heading wrapper discards rendered-cell and selection metadata
- confidence: sure

## Hidden fields in object bars lose their hidden marker
- where: packages/ui/src/components/PanelCells/ObjectLeaf.tsx:80 (ObjectLeaf)
- scenario: Turn on the panel's keep-hidden mode with a field in an object bar hidden by showIf. renderCells reports the field hidden, but the bar adapter discards that flag and supplies only selection attributes. A hidden control appears as an ordinary visible control.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: object bar conversion drops hidden state
- confidence: sure

## A section between two top-level leaves fails to break their pairing
- where: packages/ui/src/components/PanelCells/model.ts:164 (flatten)
- scenario: A root section declares data.x, then a named section, then data.y, with data.x paired with data.y. The root flattening step pools both leaves into the same run and pairs them, while the identical sequence inside a named section preserves the intervening section as a run boundary.
- evidence: read
- severity: low
- fix:
- size: function
- cause: top-level leaf collection omits section boundaries before pairing
- confidence: sure

## A shared action looks active when only one kind's active condition holds
- where: packages/ui/src/components/PanelCells/conditions.ts:63 (conditionedSections)
- scenario: Two selected kinds expose the same action path and action definition with different activeIf predicates. Every record satisfies one predicate and fails the other. Both actions survive the meaning intersection, and the union of active paths marks the shared action active even though one selected kind's equivalent action is inactive.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: active paths union across kinds despite all-target activation
- confidence: sure

## Fused flags drop the reason why a segment is disabled
- where: packages/ui/src/components/PanelCells/cells.tsx:170 (FlagBar)
- scenario: A paired toggle has a false enableIf and a disabledReason while its partner stays enabled. The row has no disabled reason scope because only one field is disabled. The segment receives disabled alone, losing the reason and the reason-bearing disabled segment's focus behavior.
- evidence: read
- severity: low
- fix:
- size: line
- cause: segment item copies disabled without disabledReason
- confidence: sure

## Keep-hidden mode marks a shared field hidden even when a selected kind shows it
- where: packages/ui/src/components/PanelCells/conditions.ts:62 (conditionedSections)
- scenario: Two kinds declare the same numeric field with different showIf predicates. Across the selected records the first predicate holds and the second fails. In keep-hidden mode the field survives the intersection but gets a hidden badge from the second kind, although the first selected kind shows it. This disagrees with the any-match policy used for entry visibility in the same function.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hidden paths union across kinds despite any-match visibility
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
