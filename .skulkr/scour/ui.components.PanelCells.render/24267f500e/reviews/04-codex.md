## Selecting enough records with dynamic numeric bounds crashes the panel
- where: packages/ui/src/components/PanelCells/nodeBounds.ts:74 (leafAcross)
- scenario: Select a large imported scene with roughly 200,000 nodes sharing a numeric leaf with a finite record-dependent maximum. The panel passes every maximum as a separate argument to Math.max and exceeds the JavaScript engine's argument limit instead of rendering the loosest maximum.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: unbounded argument spread
- confidence: sure

## Numeric bounds inside union variants are dropped on panel writes
- where: packages/ui/src/components/PanelCells/nodeBounds.ts:19 (boundAt)
- scenario: Select two nodes with the same tagged union variant and a numeric field whose maxAt is 10 on one node and 20 on the other. The variant editor writes the whole tagged object and boundAt returns it unchanged because the schema leaf is a union. An edit to 15 can store 15 on the node limited to 10 instead of clamping that node independently.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: recursive bounding skips union variants
- confidence: sure

## A labeled nested object field disables its own re-enable switch
- where: packages/ui/src/components/PanelCells/objectFieldRows.tsx:82 (objectFieldRows)
- scenario: A non-block object field inside another object has enableIf depending on its own boolean field. When the boolean is false, the condition pass leaves that switch enabled, but the labeled row wraps the whole nested editor in a disabled scope. The reader cannot turn the nested object back on with its switch.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: nested rows discard the selfHeld flag
- confidence: sure

## A disabled object alias can still edit its target's fields
- where: packages/ui/src/components/PanelCells/panelCells.ts:81 (leafContext)
- scenario: Draw a block object alias over an external schema, with an enableIf on the alias that currently fails. Its own context is disabled, but each field uses the external target's disabledAt and stays editable if the target is enabled. The alias's condition should disable those fields.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: target field status omits alias-level conditions
- confidence: sure

## An alias reset uses the direct row's default when both rows share a path
- where: packages/ui/src/components/PanelCells/panelSource.ts:38 (panelSource)
- scenario: Give the direct data.size leaf default 10 and put a second row in another section through an alias into over, where data.size defaults to 20. Reset the alias row by itself. The path lookup always picks the direct leaf, so reset stores 10, or offers no reset if the current value is already 10. The alias row should reset under its own target schema.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/panelCells.ts, packages/ui/src/components/PanelCells/panelSections.tsx
- size: design
- cause: distinct row schemas collapsed into one path entry
- confidence: sure

## A hidden section repeats its badge on every cell in a nested bar
- where: packages/ui/src/components/PanelCells/panelSections.tsx:197 (drawSection)
- scenario: Enable markHidden and let a titled section's showIf fail while it contains a bar of three fields. The section shows one hidden badge in its heading and the bar still shows three more. Descendants should defer to the section badge when the whole section is marked.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: bar drawing drops the inherited hush flag
- confidence: sure

## A fused bar cell is styled hidden when only its first flag is hidden
- where: packages/ui/src/components/PanelCells/panelSections.tsx:51 (barSection)
- scenario: With markHidden on, put paired toggle booleans in a bar with a failing showIf on the first and a visible second. The combined cell receives data-pref-hidden from the first flag's key while its aggregated hidden state is false and it receives no badge. Cell-level hidden styling should apply only when every flag in the cell is hidden.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: cell marker reads the first key instead of the aggregate
- confidence: sure

## Row resets can change a field whose renderer collapsed it
- where: packages/ui/src/components/PanelCells/panelSections.tsx:88 (labeledRow)
- scenario: Pair width and height, give both nondefault values, and return null from the width renderer. Reset the visible height row. The reset also changes width because its plan uses all schema leaves rather than the cells that survived rendering. The collapsed field has no visible control in the row being reset.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/cells.tsx
- size: function
- cause: reset uses schema row membership after rendering prunes cells
- confidence: likely

## A row can edit and reset a field declared read-only by another selected kind
- where: packages/ui/src/components/PanelCells/sameMeaning.ts:7 (leafMeaning)
- scenario: Select two kinds sharing the same numeric property and default, with readout true only on the second kind. With the editable kind first, the intersection keeps an editable field and edits or resets both nodes. Reversing selection order makes the same field read-only. The readout declaration should prevent editing its node in either order.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: semantic comparison discards authoring permission
- confidence: sure

## Union fields disappear from the multi-kind panel when only their labels differ
- where: packages/ui/src/components/PanelCells/sameMeaning.ts:22 (leafMeaning)
- scenario: Two kinds share a tagged union property with identical variants and defaults, but the same variant's numeric field is called Width in one schema and Thickness in the other. The entire property disappears when both kinds are selected even though its values have the same meaning and the panel could use the first kind's presentation.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: semantic projection does not recurse into variants
- confidence: sure

## Moving an object field to a different named section removes it from mixed-kind selection
- where: packages/ui/src/components/PanelCells/sameMeaning.ts:16 (membersMeaning)
- scenario: Two kinds hold identical data.style objects with the same width field, but one puts width directly in children and the other puts it under a nonconditional Dimensions section. Selecting both drops data.style even though section membership changes neither the field's stored path nor its value schema.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: semantic comparison retains section keys and nesting
- confidence: sure

## Marking a union field selects the whole union row
- where: packages/ui/src/components/PanelCells/selection.tsx:32 (panelShownPath)
- scenario: A selected node holds a tagged union with an editable width field. Click that field and feed its onMark path back as marked. The field row exists, but the panel highlights and scrolls to the enclosing union because path resolution stops at any leaf other than an object.
- evidence: read
- severity: medium
- fix: packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx
- size: design
- cause: path resolution ignores drawn union variant fields
- confidence: sure

## Marking an object alias field can open a different tab
- where: packages/ui/src/components/PanelCells/selection.tsx:150 (sectionHolds)
- scenario: Put two aliases of data.style in neighboring tabs and mark the second alias's width field by its alias-qualified path. The mark is normalized to data.style.width, both tabs claim it, and PanelTabs opens the first tab. The mark should lead to the tab containing the named alias.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/objectField.tsx, packages/ui/src/components/PanelCells/ObjectLeaf.tsx, packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx
- size: design
- cause: display identity is lost when alias fields normalize to the storage path
- confidence: sure

## An object pair can mark the row of a field that rendered nothing
- where: packages/ui/src/components/PanelCells/selection.tsx:64 (sharedFields)
- scenario: Pair two neighboring object fields and use a renderer returning null for the first. The surviving field's row uses its own DOM key. Mark that field and the selection map redirects to the omitted first field's key, leaving no row highlighted or found for scrolling.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/objectFieldRows.tsx
- size: function
- cause: selection derives pair ownership before controls collapse
- confidence: sure

## Action aliases lose the target's pressed state
- where: packages/ui/src/components/PanelCells/panelCells.ts:84 (leafContext)
- scenario: Put an alias of a toggle action with activeIf in a different section from the action itself. When the condition holds, the direct action button is pressed but its alias button is not. The active set only records the action under its target key, while the alias context checks the alias key alone.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/conditions.ts
- size: function
- cause: active state of the resolved action is not carried to the alias
- confidence: sure

## Bar paint editors can recall another node's gradient after selection changes
- where: packages/ui/src/components/PanelCells/renderLeaf.tsx:60 (renderBuiltin)
- scenario: Open a paint swatch in a bar, switch node A's gradient to solid, and change the selection programmatically to node B while the swatch popover remains open. Switching B's solid to a gradient can recall A's stops because the bar keeps the same editor instance at the same path. Row paint controls already use selectionKey to clear that memory.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/renderLeaf.tsx, packages/ui/src/components/Bar/renderBarLeaf.tsx
- size: function
- cause: selection identity reaches only row paint controls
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

<!-- done: 16 findings, files read: 10 -->
