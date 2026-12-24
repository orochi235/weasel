## A row reset can use the target's schema instead of its alias's schema
- where: packages/ui/src/components/PanelCells/panelCells.ts:135 (panelResets)
- scenario: A panel exposes a number at its own path and exposes an alias of it with a different default. If the selected node holds the direct row's default, the alias row has no reset available even when its own default differs. Reset planning replaces the alias key with the storage path before looking up the schema.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/panelSource.ts
- size: function
- cause: reset lookup collapses display identity into storage identity
- confidence: sure

## A dependent field can be stored above its sibling's final bound
- where: packages/ui/src/components/PanelCells/nodeBounds.ts:90 (objectAt)
- scenario: An object write sets capacity to 80 and size to 60, with capacity capped at 40 and size's maxAt reading capacity. The projected record used for every clamp still reports the proposed capacity of 80, so the stored result is capacity 40 and size 60. The size limit should see the capacity that the same write stores.
- evidence: read
- severity: medium
- size: design
- cause: dynamic limits read the raw write throughout clamping
- confidence: sure

## An empty custom slot can capture the lead selection and open the wrong tab
- where: packages/ui/src/components/PanelCells/selection.tsx:168 (panelMarkedPaths)
- scenario: Put an alias of an object in one tab and the direct object in a second tab that also contains another visible control. Have the direct object's custom renderer return null and request selection of its path. The direct row wins the path lookup and its tab opens even though there is no row there to mark. The visible alias loses the lookup.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/panelSections.tsx
- size: design
- cause: selection resolution inventories declarations before rendering
- confidence: sure

## An entirely hidden resettable tab shows two hidden badges
- where: packages/ui/src/components/PanelCells/panelSections.tsx:197 (rowsSection)
- scenario: With hidden fields retained for inspection, open a resettable tab whose only field is hidden by showIf. The tab body gets a hidden badge beside the section title because the reset supplies a heading control. Placement adds a second leading badge to the same body.
- evidence: read
- severity: low
- size: line
- cause: the tab body and its wrapper both render the whole-section indicator
- confidence: sure

## An object pair remounts its surviving control when the first control disappears
- where: packages/ui/src/components/PanelCells/objectFieldRows.tsx:51 (pairedRows)
- scenario: Two object fields share a labeled row. The first has a custom renderer that returns null after a value change while the second is an editable text control. The row keeps the same selection mark and still draws the text control, but React sees a different row key and remounts the text control, losing its focus and local editing state.
- evidence: read
- severity: medium
- size: line
- cause: row key follows the first surviving cell instead of the declared pair
- confidence: sure

## A dotted map key makes unchanged entries look newly written
- where: packages/ui/src/components/PanelCells/nodeBounds.ts:72 (mapAt)
- scenario: An object-valued map contains an entry named `team.red` with a value stored before a dynamic cap tightened. Edit a different map entry. The unchanged `team.red` object is looked up in the old map as nested properties `team` and `red`, so its previously held numeric field is clamped despite that entry being untouched.
- evidence: read
- severity: medium
- size: line
- cause: object path lookup used for a literal map key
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

<!-- done: 6 findings, files read: 10 -->
