## A translucent mesh looks more opaque in its patch swatch
- where: packages/ui/src/components/MeshEditor/MeshEditor.tsx:168 (previewOf)
- scenario: Set all four corners to the same 50%-alpha red with the editor's alpha controls. The mesh has uniform 50% alpha, but the preview stacks translucent corner gradients over a base that already has 50% alpha, making the swatch more opaque than the paint.
- evidence: read
- severity: medium
- fix: packages/paint/src/paintPreview.ts
- size: design
- cause: source-over stacking of interpolated alpha
- confidence: sure

## The mesh preview never reflects a change of blend space
- where: packages/ui/src/components/MeshEditor/MeshEditor.tsx:167 (previewOf)
- scenario: Use a patch with saturated red and green corners and switch from sRGB to OKLab. The rendered patch changes its intermediate colors, but its swatch keeps the identical CSS background because the mesh branch of paintPreviewCss uses only corner colors and opacity.
- evidence: read
- severity: low
- fix: packages/paint/src/paintPreview.ts
- size: design
- cause: preview drops interpolation space
- confidence: sure

## Removing an earlier mesh patch can redirect a live handle drag
- where: packages/ui/src/components/MeshEditor/MeshHandles.tsx:114 (handleEdit)
- scenario: Begin moving a control on the middle of three patches with independent control points, then remove the first patch through the owning editor. The frozen ref for patch index 1 still resolves, but now refers to the old third patch. Continuing or canceling the drag can write the middle patch's point into that third patch. The edit should end when its target is displaced.
- evidence: read
- severity: medium
- size: function
- cause: frozen positional refs validate existence only
- confidence: sure

## Open flat menus keep actions that the caller has since disabled
- where: packages/ui/src/components/MenuButton/MenuButton.tsx:96 (MenuButton)
- scenario: Open a flat items menu, then rerender with a visible row disabled because its operation is now unavailable. The open trigger retains the original mapped entries, so choosing the row still calls the latest onAction. The current disabled item should refuse selection.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/useMenuTrigger.tsx
- size: design
- cause: snapshotted row state with live callback
- confidence: sure

## Straight page tabs lose their drop marker in forced colors
- where: packages/ui/src/components/PageTabs/PageTabs.module.css:51 (.dropBefore and .dropAfter)
- scenario: Drag a page in the straight strip with forced colors active. Its only insertion indicator is an inset box shadow, which forced colors suppresses. The curved strip's SVG drop stroke explicitly uses Highlight and remains visible in the same setting.
- evidence: read
- severity: low
- size: function
- cause: shadow-only insertion indicator
- confidence: sure

## Curved tabs use local direction for screen-direction keyboard reordering
- where: packages/ui/src/components/PageTabs/PageTabsAlong.tsx:44 (PageTabsAlong)
- scenario: Put a curved strip under a reflected ancestor, so a locally rightward stretch runs left on screen. Alt+Left moves the tab earlier in run order even though the next tab lies to its left. The tangent used by keyboard reordering stays in local coordinates while the drag projects through the rendered SVG frame.
- evidence: read
- severity: low
- size: function
- cause: tangent measured before ancestor transform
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

<!-- done: 6 findings, files read: 18 -->
