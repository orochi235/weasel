## Returning a drag to the starting corner can commit a geometry change
- where: packages/ui/src/components/MeshEditor/MeshHandles.tsx:126 (handleEdit)
- scenario: Two adjoining patches imported from a document have seam corners that differ by less than the mesh handle merge tolerance. Drag their shared handle away and back to its starting screen position, then release. moveMeshHandle sets both copies to the first corner's position and offsets the second patch's controls accordingly. The resulting array differs from the starting array and commits, even though the drag returned to its origin. Returning to the start should restore each stored coordinate exactly.
- evidence: read
- severity: medium
- size: function
- cause: return to origin still runs coordinate replacement
- confidence: sure

## Completed drags keep the old mesh's handle groups alive
- where: packages/ui/src/components/MeshEditor/MeshHandles.tsx:101 (MeshHandles)
- scenario: Drag a point on a large mesh, finish the drag, and replace its value with a small mesh in the same mounted editor. The old groups and their coordinate objects stay in state until another drag or unmount, even though the rendered handles now come from the small mesh.
- evidence: read
- severity: low
- size: function
- cause: frozen groups have no cleanup at edit end
- confidence: sure

## Opening a mesh with a missing patch list crashes its color editor
- where: packages/ui/src/components/MeshEditor/MeshEditor.tsx:128 (MeshEditor)
- scenario: Open the paint inspector for a document mesh whose patch list is missing. The renderer's patchesOf and the mesh paint kind explicitly accept this document case as an empty mesh, and the mesh discriminator still accepts it. MeshEditor calls value.patches.map and throws instead of drawing an empty patch list.
- evidence: read
- severity: medium
- size: function
- cause: editor bypasses the mesh patch accessor
- confidence: sure

## The straight page strip clips half of its selection underline
- where: packages/ui/src/components/PageTabs/PageTabs.module.css:35 (selected tab rule)
- scenario: Select a tab in the straight strip. Its 2px marker begins at top -1px, but the tab starts at the top of the overflow-x:auto list. The computed vertical overflow also clips at that edge, leaving only 1px visible and keeping the marker from covering the strip's border.
- evidence: read
- severity: low
- size: line
- cause: marker extends outside its scroll container
- confidence: sure

## Open flat menu rows can invoke an action after becoming disabled
- where: packages/ui/src/components/MenuButton/MenuButton.tsx:105 (MenuButton)
- scenario: Open an actions menu while a row is enabled. While it is open, a save begins and the caller supplies new items with that row disabled. The open menu still displays and accepts the old row, and its run closure calls the newest onAction with the old enabled choice. A disabled row should refuse activation once the caller disables it.
- evidence: read
- severity: medium
- size: function
- cause: item state is captured at opening while action callback is read live
- confidence: sure

## Removing an earlier mesh patch can redirect an active drag to a different patch
- where: packages/ui/src/components/MeshEditor/MeshHandles.tsx:114 (handleEdit)
- scenario: Start dragging a corner of the second of three separate patches. While the pointer is held, remove the first patch through a document update. The captured patch index still exists and now points at the old third patch, so the drag remains open and the next move or release writes into that patch. An edit whose target can no longer be identified should end without moving the replacement.
- evidence: read
- severity: medium
- size: function
- cause: positional point references survive changes to the patch count
- confidence: sure

## The opacity draft hides an authoritative update in the same percent bucket
- where: packages/ui/src/components/OpacityRange/OpacityRange.tsx:28 (percentPart)
- scenario: Use a commit-only slider with 8-bit alpha 127/255, which displays 50%. Drag it to 70%, then let the owner replace its value with 128/255 while the drag is held. Both owner values read as 50 in the edit part, so the draft stays at 70 and release can commit it over the authoritative update. The edit protocol says an owner write supersedes the displayed draft.
- evidence: read
- severity: low
- size: function
- cause: the edit observes rounded percent instead of owner alpha
- confidence: sure

## Files read
packages/ui/src/components/MenuButton/MenuButton.tsx
packages/ui/src/components/MenuButton/index.ts
packages/ui/src/components/MeshEditor/MeshEditor.module.css
packages/ui/src/components/MeshEditor/MeshEditor.stories.tsx
packages/ui/src/components/MeshEditor/MeshEditor.tsx
packages/ui/src/components/MeshEditor/MeshHandles.stories.module.css
packages/ui/src/components/MeshEditor/MeshHandles.stories.tsx
packages/ui/src/components/MeshEditor/MeshHandles.tsx
packages/ui/src/components/MeshEditor/index.ts
packages/ui/src/components/OpacityRange/OpacityRange.module.css
packages/ui/src/components/OpacityRange/OpacityRange.stories.tsx
packages/ui/src/components/OpacityRange/OpacityRange.tsx
packages/ui/src/components/OpacityRange/index.ts
packages/ui/src/components/PageTabs/PageTabs.module.css
packages/ui/src/components/PageTabs/PageTabs.stories.module.css
packages/ui/src/components/PageTabs/PageTabs.stories.tsx
packages/ui/src/components/PageTabs/PageTabs.tsx
packages/ui/src/components/PageTabs/PageTabsAlong.tsx
<!-- done: 7 findings, files read: 18 -->
