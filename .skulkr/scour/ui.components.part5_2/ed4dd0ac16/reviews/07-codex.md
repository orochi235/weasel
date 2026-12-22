## A corner drag can pair the wrong points after a patch becomes a tensor patch
- where: packages/ui/src/components/MeshEditor/MeshHandles.tsx:128 (handleEdit)
- scenario: Start dragging a shared corner on two Coons patches, then supply a mesh that adds interior points to the first patch while keeping the existing boundary points. The active edit still accepts the original boundary refs, but the next pointer move uses the latest place callback, whose ref list now inserts an interior point before the second patch's carried controls. It writes the press snapshot using those shifted indices and hands the shifted result back to the original writer, so the neighboring patch's controls can jump. The drag should keep one point list throughout or end when its topology changes.
- evidence: read
- severity: medium
- size: function
- cause: live placement uses a different ref list from the active edit
- confidence: sure

## Changing blend space leaves every mesh swatch unchanged
- where: packages/ui/src/components/MeshEditor/MeshEditor.tsx:167 (previewOf)
- scenario: Give a patch contrasting saturated corner colors and use the editor's switch to change sRGB to OKLab. The artwork's interior changes, but the patch swatch returns the same CSS string because its preview helper uses only the corner colors and overall alpha. The swatch should reflect the blend space the editor is showing.
- evidence: read
- severity: low
- fix: packages/paint/src/paintPreview.ts
- size: function
- cause: mesh swatch ignores interpolation space
- confidence: sure

## A tab dragged across a ring's seam can miss the visible drop gap
- where: packages/ui/src/components/PageTabs/PageTabsAlong.tsx:44 (PageTabsAlong)
- scenario: Put three tabs on a full-circle Along, spaced so there is a gap at the seam. Drag the first tab backward across that seam and release in the visible gap between the second and third tabs. The pointer is unwrapped into negative distances while all tab midpoints remain on the original lap, so the target stays at index zero and the drop does nothing. Arriving at the same gap via the other direction moves the tab there.
- evidence: read
- severity: medium
- size: function
- cause: unwrapped pointer compared with single-lap tab midpoints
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

<!-- done: 3 findings, files read: 18 -->
