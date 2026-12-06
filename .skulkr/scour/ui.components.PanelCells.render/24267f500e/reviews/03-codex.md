## Dotted object fields bypass numeric bounds on write
- where: packages/ui/src/components/PanelCells/nodeBounds.ts:28 (objectAt)
- scenario: An object declares a numeric field keyed `nib.angle` with a maximum that resolves differently per selected record. The control can offer 60 because one record allows it, then write `{ nib: { angle: 60 } }` to a record capped at 30. The clamp looks for a literal `nib.angle` property and leaves 60 in place.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flat key lookup for nested object fields
- confidence: sure

## Large selections throw while combining dynamic bounds
- where: packages/ui/src/components/PanelCells/nodeBounds.ts:74 (leafAcross)
- scenario: Select hundreds of thousands of generated nodes with a common dynamically bounded numeric property and a defined maximum on every node. The panel passes one argument per node to Math.max and can exceed the JavaScript engine's argument limit instead of displaying the combined bound.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbounded spread into a function call
- confidence: sure

## Moving a field into a named section removes the shared object editor
- where: packages/ui/src/components/PanelCells/sameMeaning.ts:15 (membersMeaning)
- scenario: Two node kinds declare the same object property with the same default and numeric field definitions. One declares Width directly and the other puts Width under a Dimensions section. Section keys add nothing to field paths, but the comparator retains Dimensions as a branch and drops the entire common property from a mixed-kind selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: comparing section nesting as value structure
- confidence: sure

## Cosmetic changes inside union variants remove the shared union editor
- where: packages/ui/src/components/PanelCells/sameMeaning.ts:22 (leafMeaning)
- scenario: Two node kinds declare the same tagged union and defaults, but call the same variant field Width and Line width. The comparator strips the union's own label and leaves variant schemas raw, so a mixed-kind selection loses the whole editor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: union variants skipped during recursive normalization
- confidence: sure

## A hidden tab has no badge or dimming when shown for schema editing
- where: packages/ui/src/components/PanelCells/panelSections.tsx:217 (placed)
- scenario: Enable `markHidden` and render a tab section whose `showIf` fails. The tab still appears and opens, as intended, but neither its tab label nor panel carries a section-level hidden mark. An otherwise identical headed section is dimmed and badged.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/GroupTabs.tsx
- size: function
- cause: tab placement discards section visibility
- confidence: sure

## Bars inside hidden sections repeat hidden badges on their controls
- where: packages/ui/src/components/PanelCells/panelSections.tsx:198 (drawSection)
- scenario: Enable `markHidden` for a headed section whose `showIf` fails and that contains a nested bar with two controls. The heading carries the aggregate hidden badge, and the bar also badges both controls. The corresponding nested rows suppress their badges under the heading.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bar rendering ignores the ancestor hidden-mark suppression
- confidence: sure

## Collapsing the first field of an object pair leaves the visible row unmarkable
- where: packages/ui/src/components/PanelCells/selection.tsx:64 (sharedFields)
- scenario: An object has a pair of fields A and B. A's custom renderer returns null while B still draws. The row is keyed by B, but even a click on that row reports B only for the mark to be redirected to A. No drawn element carries A's key, so the panel can neither outline nor scroll to the row.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/objectFieldRows.tsx
- size: function
- cause: shared-row mapping precedes renderer opt-out
- confidence: sure

## Nested fields of an object alias cannot be picked independently of the target
- where: packages/ui/src/components/PanelCells/selection.tsx:34 (panelShownPath)
- scenario: Draw an object and its alias in different tabs and mark the alias's width field. The alias path is rewritten to the target field path. Both tabs claim that path and the first tab can open even though the mark asked for the second. Clicking the alias's width also reports the same key as clicking the original object's width.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/objectField.tsx, packages/ui/src/components/PanelCells/ObjectLeaf.tsx, packages/ui/src/components/PanelCells/renderLeaf.tsx
- size: design
- cause: nested selection keys conflate the alias identity with its storage path
- confidence: sure

## Selection marking can prefer an alias over the exact target row
- where: packages/ui/src/components/PanelCells/selection.tsx:27 (panelShownPath)
- scenario: Put an alias in the first section and the original property in the second. Mark the original property's exact key. Both candidates match with the same length, and the first alias wins even though the second row has the exact key the caller supplied.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: equal-ranked display-key and storage-path matches
- confidence: sure

## A nested object's disabled row also disables its designated enable switch
- where: packages/ui/src/components/PanelCells/objectFieldRows.tsx:82 (objectFieldRows)
- scenario: An object contains an ordinary labeled object field `shadow` whose `enableIf` reads its own `enabled` field. With `enabled` false, the condition walker marks the shadow object disabled and spares its enable switch. The disabled labeled row puts a disabled scope around the whole nested editor, so the switch cannot turn shadow back on.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: nested rows discard the rendered cell's selfHeld flag
- confidence: sure

## Reset stays available after it reaches the only value the panel can store
- where: packages/ui/src/components/PanelCells/panelCells.ts:132 (panelResets)
- scenario: A numeric property defaults to 100, but a selected node's dynamic maximum is currently 60. Reset writes 60 through the panel's bound-aware writer. The row and section reset plans still see 60 as different from 100, so Reset remains available and subsequent clicks cannot bring the value any closer to the default.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/panelSource.ts, packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts
- size: design
- cause: reset planning compares raw defaults while writes clamp them per record
- confidence: sure

## Block and heading controls lose their per-row reset
- where: packages/ui/src/components/PanelCells/panelSections.tsx:166 (rowsSection)
- scenario: Put a number with a nondefault stored value in a regular section without `resettable`. Its standard row offers Reset. Mark it `block`, or lift it into the heading with `heading: true`, and the edit still works but the per-leaf Reset disappears. Only the labeled-row branch creates the reset scope and renders its button.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reset wiring lives only in labeled rows
- confidence: sure

## A panel alias can display one bound and write through a different one
- where: packages/ui/src/components/PanelCells/panelSource.ts:38 (panelSource)
- scenario: A kind draws a numeric property with a maximum of 10 and also draws an alias into the external schema supplied through SelectionPanel's `over` prop. The external target at the same storage path declares a maximum of 50. The alias control offers 30, but its ordinary edit resolves through the source to the kind's direct row and stores 10. Reversing the bounds makes the alias's advertised limit the stricter one while the writer still follows the direct row.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/panelCells.ts
- size: design
- cause: path-keyed writes discard the originating row's schema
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

<!-- done: 13 findings, files read: 10 -->
