## Compound writes clamp dependent fields against values that will never be stored
- where: packages/ui/src/components/PanelCells/nodeBounds.ts:90 (objectAt)
- scenario: A custom object schema gives width a minimum of 10 and height a maxAt that reads width. Set both fields in one write to width 5 and height 8. Width becomes 10, but height is clamped to 5 because the overlay still exposes the raw width. Height 8 satisfies the bound against the stored width and should survive.
- evidence: read
- severity: medium
- fix: packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts, packages/ui/src/components/PanelCells/panelCells.ts
- size: design
- cause: bounds read a raw proposal instead of its bounded siblings
- confidence: sure

## Editing one map entry can clamp an untouched entry whose key contains a dot
- where: packages/ui/src/components/PanelCells/nodeBounds.ts:72 (mapAt)
- scenario: A map of numbers with a dynamic maximum contains the literal key “example.com”. After the maximum is lowered, edit a different key. The old-value check treats “example.com” as a nested path and misses the existing entry, so the write clamps it too. Editing a different entry should preserve its stored value.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: map keys are looked up as dotted object paths
- confidence: sure

## Resetting an alias uses the direct leaf's reset policy
- where: packages/ui/src/components/PanelCells/panelCells.ts:135 (panelResets)
- scenario: A panel draws an alias and a direct leaf for the same stored path, with different schemas supplied through the panel's alias targets. The alias can edit through its own schema, but its row reset asks for the stored path and uses the direct leaf's default and eligibility. It can disappear when the direct leaf is already at its default, even though the alias would reset to another value.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/panelSource.ts
- size: function
- cause: reset deduplication discards the rendered leaf identity
- confidence: sure

## Re-selecting a different field in the same paired tab row fails to reopen the tab
- where: packages/ui/src/components/PanelCells/panelSections.tsx:255 (placed)
- scenario: Mark the first field of a paired row in tab A, then manually open tab B. Change the controlled mark to the second field in the same pair. Both fields resolve to the same lead and holder, so useHeldTab keeps tab B open even though a new mark arrived for tab A.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: tab arrival tracking receives only the resolved row key
- confidence: sure

## A custom object renderer can leave a selected field without a visible mark
- where: packages/ui/src/components/PanelCells/selection.tsx:174 (panelMarkedPaths)
- scenario: Register a custom renderer for an object that draws one compact control and no child rows, then request a mark for one of its declared fields. The resolver returns the field path because it descends through the schema, but the panel puts its selection attributes on the object's own row. The visible object row should carry the mark when it is the only control for that value.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: field mark resolution assumes built-in rendering
- confidence: sure

## A paired object row remounts its surviving inputs when its first renderer stops drawing
- where: packages/ui/src/components/PanelCells/objectFieldRows.tsx:52 (pairedRows)
- scenario: Pair two object fields, and let the first field's custom renderer return null when the second field reaches a particular value. Editing the second field to that value switches the row key from the first field to the second, unmounting the still-visible editor and losing focus. The row already has a stable pair-first mark it can use for identity.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: row identity depends on the first surviving control
- confidence: sure

## Editing a field can rewrite a sibling lifted from a stored scalar
- where: packages/ui/src/components/PanelCells/nodeBounds.ts:84 (objectAt)
- scenario: An object leaf's fromScalar lifts an old numeric stroke width into an object with that width. The current dynamic maximum is below the old width. Editing another stroke field lifts the scalar for the edit, but objectAt compares against the raw scalar, treats width as newly edited, and clamps it. The same edit on the equivalent stored object leaves width alone.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: bounds compare against raw storage while field edits start from the lifted object
- confidence: sure

## A disabled paired row can disable an object field that its condition leaves enabled
- where: packages/ui/src/components/PanelCells/panelSections.tsx:117 (labeledRow)
- scenario: Pair an object that is off through enableIf with a disabled scalar control. The object has a field it reads in enableIf, which is individually left enabled so the user can turn the object back on. Both cells report disabled and the scalar makes the row hold its children, so the row's disabled scope also disables that enabled field.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/objectFieldRows.tsx
- size: function
- cause: mixed rows hold their children when any control relies on the row scope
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

<!-- done: 8 findings, files read: 10 -->
