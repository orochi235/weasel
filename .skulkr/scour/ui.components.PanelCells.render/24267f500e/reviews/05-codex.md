## Reset stays available after restoring a dynamically bounded number
- where: packages/ui/src/components/PanelCells/panelCells.ts:131 (panelResets)
- scenario: A number's stored reset is 0 and its current minAt is 10. At a held value of 10 the panel offers Reset, but the scene write clamps 0 back to 10. Reset remains available after the write because the planner still compares against 0. It should compare against what reset actually stores for each selected node.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/panelSource.ts, packages/ui/src/components/PrefsSource/leafContext.ts
- size: design
- cause: reset planning ignores per-record write bounds
- confidence: sure

## Concurrent changes to an object's fields clamp against the old sibling values
- where: packages/ui/src/components/PanelCells/nodeBounds.ts:31 (objectAt)
- scenario: A selection renderer replaces an object holding width 20 and height 10 with width 40 and height 30, where the height field's maxAt reads width. Height is clamped to the old width of 20 even though the same write stores width 40. Conversely, shrinking both dimensions can leave the new height above the new width.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: field bounds read the pre-write record
- confidence: likely

## Dynamic bounds disappear inside collection items and union variants
- where: packages/ui/src/components/PanelCells/nodeBounds.ts:62 (leafAcross)
- scenario: A selection panel edits an object in a list, or a union variant object, with a numeric field whose maxAt reads a scene property. Entering a number above that limit shows and stores the number. The bound is folded into min/max only while descending ordinary object leaves, and boundAt also skips lists, maps, and unions on write.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: bounds traversal stops at collection and union leaves
- confidence: sure

## A large selection can throw while resolving numeric bounds
- where: packages/ui/src/components/PanelCells/nodeBounds.ts:74 (leafAcross)
- scenario: Select all in a generated scene with hundreds of thousands of nodes, all with a numeric property using maxAt. Spreading one argument per record into Math.max exceeds the JavaScript engine's argument limit and fails to render the panel. The extremum can be accumulated without a variadic call.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbounded argument spread
- confidence: sure

## Mixed-kind selection can let a readout be edited and reset
- where: packages/ui/src/components/PanelCells/sameMeaning.ts:7 (sameMeaning)
- scenario: One node kind exposes a number as editable and another exposes the same path, default, and bounds as readout: true. Selecting both with the editable kind first gives a control and reset that write to both. Reversing the order gives a readout. Readout changes write and reset eligibility and therefore must affect compatibility.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: readout classified as presentation-only
- confidence: sure

## A variant label difference removes an otherwise compatible union property
- where: packages/ui/src/components/PanelCells/sameMeaning.ts:22 (leafMeaning)
- scenario: Two node kinds expose a union with identical tag, variants, fields, and defaults, but one names a variant “Solid” and the other “Flat.” The shared property disappears from a mixed-kind selection because the raw variant schemas are compared, even though the selection panel permits differences in how equivalent leaves are drawn.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: meaning normalization skips union variants
- confidence: sure

## A tooltip difference removes an otherwise compatible enum
- where: packages/ui/src/components/PanelCells/sameMeaning.ts:10 (leafMeaning)
- scenario: Two kinds expose the same enum at the same path and disable the same option, but supply different disabledReason text for it. The enum vanishes on multi-select even though it accepts identical values and resets identically.
- evidence: read
- severity: low
- fix:
- size: line
- cause: option presentation fields omit disabledReason
- confidence: sure

## A paired row's reset can change a field its renderer removed
- where: packages/ui/src/components/PanelCells/panelSections.tsx:88 (labeledRow)
- scenario: Pair two editable fields, give both non-default values, and have a custom renderer return null for the first. The row still draws the second, but its reset can change both fields. If only the removed field differs from default, the visible row still offers a reset that leaves its visible value untouched.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/cells.tsx
- size: function
- cause: row reset uses schema members instead of rendered cells
- confidence: sure

## An editable block row has no built-in reset
- where: packages/ui/src/components/PanelCells/panelSections.tsx:66 (blockRow)
- scenario: Edit a block object such as a stroke in a section without a section reset. Its block wrapper never plans or exposes a row reset, and its nested built-in fields never expose one either. The row should offer the reset specified for editable rows in docs/conventions.md.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: block rendering bypasses row reset handling
- confidence: sure

## Moving a control into a section heading removes its reset
- where: packages/ui/src/components/PanelCells/panelSections.tsx:153 (rowsSection)
- scenario: Use heading: true on a boolean whose default is false in a normal named section, leave resettable unset, and turn the boolean on. Moving the control into the heading removes the only row reset even though it still edits the same setting.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lifted control omitted from row reset handling
- confidence: sure

## Resettable bar sections never offer a section reset
- where: packages/ui/src/components/PanelCells/panelSections.tsx:44 (barSection)
- scenario: Set as: 'bar' and resettable: true on a section containing changed editable fields. The bar only renders the fields and has no reset action, even with a labeled lead. The same section offers a reset when drawn as a panel or tab.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bar rendering skips section reset
- confidence: sure

## Hidden bars repeat hidden badges under an already marked heading
- where: packages/ui/src/components/PanelCells/panelSections.tsx:52 (barSection)
- scenario: Enable markHidden and hide a named section with showIf. If that section contains a nested bar, the heading carries a hidden badge and the bar still gives every cell another badge. A section hidden as a whole should carry the mark on its heading for its descendants.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bar rendering drops the ancestor hush flag
- confidence: sure

## A collapsed first field can make a visible object row impossible to mark
- where: packages/ui/src/components/PanelCells/selection.tsx:64 (sharedFields)
- scenario: Pair two adjacent numeric fields inside an object and return null from the first field's custom renderer. objectFieldRows uses the surviving second field as the row key. Marking that field, including by clicking the row and feeding its reported path back to the panel, resolves to the absent first key, so neither highlighting nor scrolling finds the row.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/objectFieldRows.tsx
- size: design
- cause: selection predicts row ownership before renderer opt-outs
- confidence: sure

## Marking a field named by an alias can fail to open its tab
- where: packages/ui/src/components/PanelCells/selection.tsx:161 (PanelTabs)
- scenario: The first tab contains the real data.style object and the second tab contains an alias called quickStyle. Mark quickStyle.size. The lookup rewrites this to data.style.size, both tabs claim it, and find opens the first tab. The alias's tab should open for a mark explicitly addressed through that alias.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/objectField.tsx, packages/ui/src/components/PanelCells/panelSections.tsx, packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx
- size: design
- cause: descendant marks lose alias row identity
- confidence: sure

## A target's exact path can mark an earlier alias instead
- where: packages/ui/src/components/PanelCells/selection.tsx:28 (panelShownPath)
- scenario: Put a quickOpacity alias before the real data.opacity row and mark data.opacity. Both match with equal path lengths, so the alias wins even though the requested path is the real row's exact key. Marking the alias by its own key should still work independently.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: alias fallback ties with an exact row-key match
- confidence: sure

## Marking a paired flag inside a bar popover looks for a nonexistent cell
- where: packages/ui/src/components/PanelCells/selection.tsx:136 (panelMarkedPaths)
- scenario: Place an object with paired toggle fields in a panel-level bar and mark its second flag. The object opens a popover containing a paired row keyed by the first flag. Selection skips sharedFields for objects in bars, so it searches for the absent second key and cannot mark the row even when the popover is open.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bar membership is treated as applying to the popover contents
- confidence: sure

## An externally resolved object alias can remain editable when its own condition disables it
- where: packages/ui/src/components/PanelCells/panelCells.ts:81 (leafContext)
- scenario: Supply over with an enabled object property and declare a block object alias whose own enableIf is false. The alias context is disabled, but its child controls ask only the external target's disabledAt and remain editable. Changing a field writes to the scene despite the alias condition.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/objectFieldContext.ts
- size: function
- cause: external target field conditions replace alias-level disablement
- confidence: sure

## Deduplicating marks can change which row opens and scrolls into view
- where: packages/ui/src/components/PanelCells/selection.tsx:144 (panelMarkedPaths)
- scenario: Request marks for [data.a, data.c, data.b], where data.a and data.b share a row in the first tab and data.c is in the second. The mapped sequence is [data.a, data.c, data.a], but first-occurrence deduplication leaves data.c last. The second tab opens even though the last requested mark is in the first tab.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: first-occurrence deduplication loses the requested lead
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

<!-- done: 18 findings, files read: 10 -->
