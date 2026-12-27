## Visibility solo turns off dependencies of a required row
- where: packages/ui/src/components/LayerList/layerSolo.ts:38 (soloLayer)
- scenario: Start with three visible rows where Detail depends on Carrier and Carrier depends on Base. Alt-click Detail's visibility checkbox. The solo keeps Detail and Carrier on but turns Base off, so Carrier and Detail disappear. All three explicit visibility dependencies should be satisfied.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: explicit visibility dependencies are resolved for only one step
- confidence: sure

## Soloing a group hides dependencies required by the children it keeps
- where: packages/ui/src/components/LayerList/layerSolo.ts:29 (soloLayer)
- scenario: Put Detail under Folder and give Detail a visibility dependency on a visible Base in another branch. Alt-click Folder's visibility checkbox. Detail's own checkbox state stays on, but Base is switched off and Detail disappears. Solo should preserve the visibility of the descendants it keeps.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: traversal skips the soloed branch's descendants entirely
- confidence: sure

## Folding removed rows leaves an unbounded history of their IDs
- where: packages/ui/src/components/LayerList/LayerList.tsx:47 (HeldLayerList)
- scenario: In an uncontrolled list with onRemove, repeatedly insert, fold and remove groups with fresh IDs. Each toggle record remains in the map after removal and is copied on subsequent toggles. Keep fold overrides for existing rows so the live list bounds the retained state.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: fold overrides are merged without pruning absent rows
- confidence: sure

## Reparenting a row during rename silently resets its draft
- where: packages/ui/src/components/LayerList/RowParts.tsx:48 (RenameField)
- scenario: Open the rename field for a child, type a new name, then have the owner reparent that child into another expanded group while retaining its ID. The recursive Tree renders the row under a different parent, so the field remounts with the old label and autofocuses again. Enter now silently drops the typed name. Keeping the rename open should preserve the draft across the move.
- evidence: read
- severity: low
- fix: packages/ui/src/components/LayerList/LayerList.tsx, packages/ui/src/components/LayerList/layerNodes.tsx
- size: design
- cause: draft belongs to a row instance while the rename session belongs to its ID
- confidence: sure

## Files read

packages/ui/src/components/LayerList/LayerList.module.css
packages/ui/src/components/LayerList/LayerList.stories.module.css
packages/ui/src/components/LayerList/LayerList.stories.tsx
packages/ui/src/components/LayerList/LayerList.tsx
packages/ui/src/components/LayerList/RowParts.tsx
packages/ui/src/components/LayerList/index.ts
packages/ui/src/components/LayerList/layerList.fixture.tsx
packages/ui/src/components/LayerList/layerListProps.ts
packages/ui/src/components/LayerList/layerNodes.tsx
packages/ui/src/components/LayerList/layerSolo.ts
packages/ui/src/components/LayerList/layerTree.ts

<!-- done: 4 findings, files read: 11 -->
