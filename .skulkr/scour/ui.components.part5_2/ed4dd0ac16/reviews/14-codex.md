## Changing a mesh patch from Coons to tensor during a drag leaves the new interior control behind
- where: packages/ui/src/components/MeshEditor/MeshHandles.tsx:113 (handleEdit)
- scenario: Drag a corner of a 12-point patch, then replace the patch in place with its 16-point tensor form while keeping the corner and edge controls. The original edit part still reads successfully because all its refs exist. The next pointer move uses the latest place function and includes the new interior neighbor in its output, but the original edit part only writes its original refs. The interior neighbor stays behind while the corner moves, despite the tensor corner carrying it. The edit should keep a consistent point set throughout or end when the patch changes form.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/handleOverlay.tsx
- size: design
- cause: placement and edit use different point sets after a topology change
- confidence: sure

## Mesh patch swatches ignore the blend-space switch
- where: packages/ui/src/components/MeshEditor/MeshEditor.tsx:167 (previewOf)
- scenario: Use the two-patch story with saturated corner colors and switch from sRGB to OKLab. The mesh's interpolate value changes, but the preview is the exact same CSS because paintPreviewCss's mesh path only uses colors and alpha. The swatch should show the new blend between the same corners.
- evidence: read
- severity: medium
- fix: packages/paint/src/paintPreview.ts
- size: function
- cause: mesh preview does not sample the chosen interpolation space
- confidence: sure

## An open MenuButton still runs an item after the caller disables it
- where: packages/ui/src/components/MenuButton/MenuButton.tsx:94 (MenuButton)
- scenario: Open a menu of flat items with Delete enabled. While it is open, rerender the same trigger with a new items array marking Delete disabled after a permission or selection change. The portal still holds the old entry, and activating it invokes the latest onAction with Delete. The currently disabled row should be inoperable.
- evidence: read
- severity: medium
- size: function
- cause: open rows retain old availability while actions read the latest render
- confidence: sure

## The straight page strip clips half of the selected-tab underline
- where: packages/ui/src/components/PageTabs/PageTabs.module.css:35 (selected-tab rule)
- scenario: Select any tab in the straight strip. The 2px underline starts at -1px, but the list's overflow-x:auto makes vertical overflow clip at the scrollport too. Only the inside pixel shows instead of a 2px marker across the strip's top edge.
- evidence: read
- severity: low
- size: line
- cause: selected marker extends outside the scrolling list
- confidence: sure

## Mesh swatches overstate the opacity of uniformly translucent patches
- where: packages/ui/src/components/MeshEditor/MeshEditor.tsx:167 (previewOf)
- scenario: Set all four corner alpha sliders to 50% in the one-patch story. The actual mesh has uniform half opacity, but the preview draws four overlapping translucent radial gradients over a half-opacity linear gradient. At the center the additional layers make the swatch substantially more opaque than half.
- evidence: read
- severity: medium
- fix: packages/paint/src/paintPreview.ts
- size: function
- cause: source-over compositing substitutes for interpolation of corner alpha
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

<!-- done: 5 findings, files read: 18 -->
