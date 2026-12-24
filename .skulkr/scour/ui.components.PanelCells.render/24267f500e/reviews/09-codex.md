## Bounds within a compound write read the proposed values before clamping
- where: packages/ui/src/components/PanelCells/nodeBounds.ts:90 (objectAt)
- scenario: A compound write proposes cap=100 and width=80, with cap limited to 50 and width's maxAt reading cap. The write stores cap=50 and width=80 because the bound reader still sees cap=100. Width should respect the cap that is stored.
- evidence: read
- severity: medium
- size: design
- cause: fixed snapshot of the unclamped write
- confidence: sure

## A reset on an enabled alias uses the target row's reset policy
- where: packages/ui/src/components/PanelCells/panelCells.ts:135 (panelResets)
- scenario: An enabled alias resolved through an alternate target schema shares a path with a direct leaf whose default differs. Resetting the alias row looks up the direct leaf by target path, then writes the direct default. The schema used to render the alias should determine its reset.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/panelSource.ts
- size: function
- cause: alias key discarded during reset planning
- confidence: sure

## A bound read into a list being written misses the proposed entry
- where: packages/ui/src/components/PanelCells/nodeBounds.ts:19 (recordAfter)
- scenario: An inspector writes a list of records whose numeric field has a maxAt such as data.rows.0.cap. While clamping the new entries, the overlay sends 0.cap through prefObjectField, which rejects the array at its first step. The proposed cap should be available to the bound read.
- evidence: read
- severity: medium
- size: function
- cause: object-only lookup for list descendants
- confidence: sure

## A dotted map key loses its previous value during bound checks
- where: packages/ui/src/components/PanelCells/nodeBounds.ts:72 (mapAt)
- scenario: Enter a map key such as config.json, set its value to 80, then lower the cap it reads to 50 and edit a different entry. The unchanged entry is clamped to 50 because its previous value is looked up as the nested path config.json. A map write should preserve unchanged entries.
- evidence: read
- severity: medium
- size: line
- cause: path lookup for a literal map key
- confidence: sure

## A paired object row remounts its surviving control when the first control disappears
- where: packages/ui/src/components/PanelCells/objectFieldRows.tsx:51 (pairedRows)
- scenario: In an object pair, the first field's custom renderer returns null after a property change while the second field stays rendered. The row key switches to the second field, remounting it and losing its focus or in-progress input. The pair's first field is already retained as the stable row mark and can identify the row across this change.
- evidence: read
- severity: medium
- size: line
- cause: row identity taken from first rendered cell
- confidence: sure

## Section reset changes leaves whose custom renderer omitted them
- where: packages/ui/src/components/PanelCells/panelSections.tsx:211 (sectionReset)
- scenario: A resettable section has one visible leaf and another changed leaf whose renderer returns null. The visible row's reset policy only includes drawn leaves, but the section reset writes both leaves, and can even be enabled solely by the omitted leaf.
- evidence: read
- severity: medium
- size: function
- cause: reset scope derived from declared rows instead of rendered controls
- confidence: sure

## Marks for fields of a custom object control resolve to nonexistent rows
- where: packages/ui/src/components/PanelCells/selection.tsx:168 (panelMarkedPaths)
- scenario: Install a custom renderer for data.style that draws one control for the object and select data.style.opacity. The resolver descends into the schema and marks data.style.opacity, but the custom control occupies the data.style row and supplies no child row. The mark should fall back to that row.
- evidence: read
- severity: medium
- size: function
- cause: selection descent ignores custom renderer boundaries
- confidence: sure

## Switching the requested field within the same pair does not reopen its tab
- where: packages/ui/src/components/PanelCells/panelSections.tsx:255 (placed)
- scenario: Select the first field of a pair in tab A, manually switch to tab B, then externally select the second field of the pair. The resolved lead and its holder are identical for both fields, so useHeldTab leaves B open even though a new requested mark arrived in A.
- evidence: read
- severity: medium
- size: function
- cause: tab arrival keyed only by resolved row
- confidence: sure

## An alias's shorter own prefix can mask its more specific target path
- where: packages/ui/src/components/PanelCells/selection.tsx:45 (panelShownPath)
- scenario: A panel alias marked data.style points into an alternate schema at data.style.stroke and draws an object with a width field. A request for data.style.stroke.width matches both prefixes, but the resolver takes data.style, tries to descend through a stroke field on the alias, and falls back to the alias row. Using the longer target prefix would resolve the width row under data.style.width.
- evidence: read
- severity: low
- size: line
- cause: own-prefix match prevents testing the longer target prefix
- confidence: sure

## A resettable bar gives its reset button the same React key as a field named reset
- where: packages/ui/src/components/PanelCells/panelSections.tsx:61 (barSection)
- scenario: A bar includes a leaf with key reset, such as a root-level alias named reset, and the section is resettable. Both siblings use the React key reset. React reports duplicate keys and can reconcile the wrong child when the field is conditionally removed or restored.
- evidence: read
- severity: low
- size: line
- cause: synthetic key shares the leaf key namespace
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

<!-- done: 10 findings, files read: 10 -->
