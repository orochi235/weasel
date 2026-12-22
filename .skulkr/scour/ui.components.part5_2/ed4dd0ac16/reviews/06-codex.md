## A corner drag can write an edge control into the wrong point after a patch changes type
- where: packages/ui/src/components/MeshEditor/MeshHandles.tsx:126 (handleEdit)
- scenario: Drag a corner shared by two Coons patches and let the caller write back a preview. While the drag is open, replace the first patch with a tensor patch preserving its boundary. Its new interior point lands between the two patches' carried controls in the recalculated refs. DragPoint calls the latest place with the original edit.from, and the open edit writes the result using the original refs. The first newly inserted interior position is now written into the second patch's edge-control slot, instead of preserving or safely ending the original edit.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/handleOverlay.tsx
- size: function
- cause: live placement changes the ordering of the captured edit part
- confidence: sure

## The patch swatch overstates mesh opacity
- where: packages/ui/src/components/MeshEditor/MeshEditor.tsx:167 (previewOf)
- scenario: Set a solid-colored mesh to 50% with the opacity slider in PaintInput. The preview helper fades its base and four radial layers independently before CSS composites them. At the center, the partially opaque radials stack over the already 50%-opaque base, making the swatch more than 50% opaque. The mesh shader applies opacity once to the finished surface.
- evidence: read
- severity: low
- fix: packages/paint/src/paintPreview.ts
- size: function
- cause: opacity applied to each compositing layer
- confidence: sure

## The horizontal scrollport clips the selected page marker at the strip border
- where: packages/ui/src/components/PageTabs/PageTabs.module.css:21 (.strip .list)
- scenario: Select a page in the straight strip, including the ManyPages story. The selected tab's two-pixel marker starts at top: -1px to cover the strip border. Horizontal auto overflow makes the list a scrollport on both axes, so the pixel that should cover the border is clipped even when all pages fit.
- evidence: read
- severity: low
- size: function
- cause: tab marker extends outside the list's overflow clip
- confidence: sure

## Switching the enclosing track between straight and curved drops tab focus
- where: packages/ui/src/components/PageTabs/PageTabs.tsx:49 (PageTabs)
- scenario: A keyboard user focuses a page tab and changes a track-shape setting from a line to an arc while the page strip remains present. React replaces the straight component subtree with the curved one, removing the focused tab. Neither branch restores focus to the same page, so subsequent tab navigation resumes outside the strip.
- evidence: read
- severity: low
- fix: packages/ui/src/components/PageTabs/PageTabsAlong.tsx
- size: function
- cause: layout variants remount all tab elements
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

<!-- done: 4 findings, files read: 18 -->
