## A large selection throws when drawing a dynamically bounded control
- where: packages/ui/src/components/PanelCells/nodeBounds.ts:74 (leafAcross)
- scenario: Select 150,000 records whose numeric property has a finite resolved maxAt. Spreading all resolved bounds into Math.max can exceed the JavaScript engine's argument limit and throw instead of drawing the control with the largest maximum.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: unbounded argument spread
- confidence: sure

## Disabled object rows can disable an enabled child inside a nested object
- where: packages/ui/src/components/PanelCells/objectFieldRows.tsx:82 (objectFieldRows)
- scenario: Put a nested object in an ordinary labeled field row and give that object an enableIf that leaves its own controlling field enabled. The nested object cell reports disabled, so the outer LabeledRow's default holds behavior disables the entire subtree, including the controlling field. The corresponding panel row honors the cell's selfHeld flag and allows its child controls to determine their own disabled states.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: dropped selfHeld state
- confidence: sure

## A paired object field loses its selection mark when the first renderer returns null
- where: packages/ui/src/components/PanelCells/selection.tsx:64 (sharedFields)
- scenario: Pair object fields A and B and give A a custom renderer that returns null. Selecting B resolves to A, but objectFieldRows assigns the surviving row B's path after renderCells drops A. The visible row is neither highlighted nor scrolled into view.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/objectFieldRows.tsx
- size: design
- cause: selection mapping uses schema pairs rather than rendered rows
- confidence: sure

## A bar repeats hidden badges underneath a section already marked hidden
- where: packages/ui/src/components/PanelCells/panelSections.tsx:198 (drawSection)
- scenario: Draw a named section with a nested bar under markHidden and make the outer section's showIf fail. The outer heading gets a badge, and the bar still adds a badge to each hidden cell because its branch drops hush. The heading should carry the single mark for the subtree.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: bar dispatch ignores ancestor hidden state
- confidence: sure

## A visible group of paired flags is dimmed when its first flag is hidden
- where: packages/ui/src/components/PanelCells/panelSections.tsx:51 (barSection)
- scenario: Draw two paired toggle booleans in a bar with markHidden enabled, the first hidden by showIf and the second visible. The fused cell has hidden=false, but the wrapper uses the first flag's path to set data-pref-hidden, dimming the visible flag along with it.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: wrapper uses first flag's hidden state instead of fused cell state
- confidence: sure

## A mixed-kind selection can edit and reset another kind's read-only property
- where: packages/ui/src/components/PanelCells/sameMeaning.ts:7 (sameMeaning)
- scenario: Select nodes of two kinds with otherwise identical numeric schemas for data.size, where the second declares readout:true. With the editable kind first, the panel treats the second schema as equivalent, draws an editor and reset, and writes to both nodes. The two schemas disagree about whether the property accepts edits or resets.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: readout stripped as presentation metadata
- confidence: sure

## Renaming a union variant hides a common property in mixed-kind selections
- where: packages/ui/src/components/PanelCells/sameMeaning.ts:25 (leafMeaning)
- scenario: Two node kinds define the same union at data.settings with the same tags, variant fields and defaults, but give one variant different display names. Selecting both kinds removes the common property because variants are compared raw, including the names.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: union variants omitted from presentation normalization
- confidence: sure

## Numeric fields inside unions, lists and maps skip per-record bounds
- where: packages/ui/src/components/PanelCells/nodeBounds.ts:20 (boundAt)
- scenario: Put a number field in a union variant, with maxAt reading data.capacity. Edit the field to 80 on a node whose capacity is 30. The editor receives the unresolved variant schema and writes the whole union, which boundAt returns unchanged. The same bypass applies to number items in lists and maps. The stored number should be bounded by the individual record's capacity.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: bound resolution and enforcement only descend through objects
- confidence: sure

## The reset button stays enabled after resetting a dynamically bounded number
- where: packages/ui/src/components/PanelCells/panelCells.ts:133 (panelResets)
- scenario: Give a number a default of 100 and maxAt equal to its record's capacity of 40. Reset from 20. The commit clamps the default to 40, but subsequent reset planning still compares 40 to 100 and keeps offering a reset that cannot change the value.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/panelSource.ts
- size: design
- cause: reset comparison ignores per-record bounds
- confidence: sure

## An alias into an external schema writes through the direct row's different schema
- where: packages/ui/src/components/PanelCells/panelSource.ts:38 (panelSource)
- scenario: Declare a direct data.size row with max 10 and an alias of data.size into an over schema with max 100. Both rows render, and the alias accepts 70, but the path-only source routes the write through the direct leaf and stores 10. The alias should write using the schema it draws.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/panelCells.ts
- size: design
- cause: distinct leaf schemas collapsed by storage path
- confidence: sure

## Selecting an object alias's field can open the tab containing its target
- where: packages/ui/src/components/PanelCells/selection.tsx:151 (sectionHolds)
- scenario: Put data.style in the first tab and an alias named look in the second tab. Programmatically mark look.size. The mark resolves to data.style.size, and both tabs claim that lead. PanelTabs picks the first and shows the direct property instead of the alias tab.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/panelCells.ts, packages/ui/src/components/PanelCells/ObjectLeaf.tsx
- size: design
- cause: alias field mark loses its row identity
- confidence: sure

## A paired row can reset a property whose renderer opted out
- where: packages/ui/src/components/PanelCells/panelSections.tsx:88 (labeledRow)
- scenario: Pair two numeric fields with edited values and have the renderer for one return null. The surviving field's labeled row still plans a reset from both schema leaves. Pressing its reset silently resets the collapsed property as well.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/cells.tsx
- size: function
- cause: row reset uses schema leaves instead of surviving controls
- confidence: sure

## Regrouping object fields hides a common property in mixed-kind selections
- where: packages/ui/src/components/PanelCells/sameMeaning.ts:17 (membersMeaning)
- scenario: Two kinds store identical data.style objects with a size field. One schema places size under an Appearance section and the other places it directly under the object. Selecting both removes data.style even though the section is purely layout and neither the size path nor its value rules changed.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: comparison preserves non-value section keys and nesting
- confidence: sure

## Selecting a rendered union field marks the entire union
- where: packages/ui/src/components/PanelCells/selection.tsx:32 (panelShownPath)
- scenario: A uniform selection shows the linear variant of a union, with an Angle row at data.gradient.angle. Clicking that row reports its field path, but passing the path back as marked selects the whole union because the resolver only descends through kind object.
- evidence: read
- severity: medium
- fix: packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx
- size: design
- cause: selection resolver ignores the rendered union variant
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

<!-- done: 14 findings, files read: 10 -->
