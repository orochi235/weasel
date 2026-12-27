## Visibility solo hides the container of a required row
- where: packages/ui/src/components/LayerList/layerSolo.ts:42 (soloLayer)
- scenario: A Box row depends on Group, which is nested inside an Artwork folder whose visibility gates all its children. Alt-clicking Show Box keeps Group on but switches Artwork off. Group is then effectively hidden by Artwork, so Box is hidden too. Solo should keep Artwork visible along with Group in a list whose nesting represents actual containment.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/LayerList/layerSolo.ts
- size: function
- cause: dependency rows added without their containing layers
- confidence: sure

## A rename loses its draft and reopens when its row is reparented
- where: packages/ui/src/components/LayerList/LayerList.tsx:68 (HeldLayerList)
- scenario: Start renaming a rectangle and type a new name. While the field is open, a shared document update reparents the rectangle to a different open group with the same rectangle ID. Tree unmounts the old row and mounts a new one under the new parent. The list still marks that ID as renaming, so a freshly autofocused field opens with the old name and the typed draft disappears. A rename that remains open should retain its draft across this move.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/LayerList/LayerList.tsx, packages/ui/src/components/LayerList/RowParts.tsx
- size: design
- cause: rename identity survives reparenting while the row-local draft does not
- confidence: sure

## Alt-clicking an already locked single layer reports an empty change
- where: packages/ui/src/components/LayerList/RowParts.tsx:98 (LockToggle)
- scenario: A new document has one editable layer. Lock it, then Alt-click its lock again. The sole toggle is already on and there are no other toggles to switch on, so soloLayer returns an empty record. LockToggle still calls onLockChange, which the prop describes as a report of changed layers. A consumer that records each callback as an editor action receives a spurious action. The visibility control suppresses the equivalent empty report.
- evidence: read
- severity: low
- fix: packages/ui/src/components/LayerList/RowParts.tsx
- size: function
- cause: missing empty-change guard
- confidence: sure

## A long add kind can extend past the panel even after the palette wraps
- where: packages/ui/src/components/LayerList/LayerList.module.css:36 (.add)
- scenario: Give a 160px inspector an add kind named "BackgroundReferenceImage". The palette wraps buttons onto separate lines, but the button's automatic minimum width includes the entire unbreakable label plus padding. It extends past the panel instead of fitting, leaving some of the label outside the panel or causing horizontal overflow.
- evidence: read
- severity: low
- fix: packages/ui/src/components/LayerList/LayerList.module.css
- size: line
- cause: unbreakable button text sets a minimum width larger than the panel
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
