## Adapter-resolved dependencies carry no `children`, so a boolean group's group operand vanishes without a scene
- where: packages/core/src/canvas/adapterDerivedPath.ts:41 (adapterDerivedPathOf, depOf)
- scenario: an adapter-only consumer (`buildSceneLayer` with no `derivedPathOf`, or `adapterPickSource`) has a boolean group (`kind: 'mark'`, `dependsOn: 'children'`) whose children include a structural `GroupNode`. `operandOf` (core/scene/booleanOfChildren.ts:31) reads a group operand's outline from `dep.children ?? []`. `depOf` here builds `{ node, pose, path }` with no `children`, so the group contributes no operand: a union drops it, and a subtract whose backmost child is a group subtracts from the wrong shape. The scene-wired `SlotDep` (canvas/derivedPath.ts:194) supplies `children`, so the same tree paints and picks differently with and without a scene. It should expose `children` as `childrenOf(id).map(depOf)`.
- evidence: read
- severity: low
- fix: packages/core/src/canvas/adapterDerivedPath.ts
- size: line
- cause: dep shape missing `children` field the scene path provides
- confidence: likely

## Files read
packages/core/src/canvas/Canvas.tsx
packages/core/src/canvas/CanvasView.tsx
packages/core/src/canvas/CursorCoordsHud.tsx
packages/core/src/canvas/DrawCanvas.tsx
packages/core/src/canvas/GestureReason.module.css
packages/core/src/canvas/GestureReason.tsx
packages/core/src/canvas/ModalityHud.tsx
packages/core/src/canvas/NodeShape.ts
packages/core/src/canvas/PickHud.tsx
packages/core/src/canvas/SceneCanvas.tsx
packages/core/src/canvas/SceneViewCanvas.tsx
packages/core/src/canvas/SurfaceCanvas.tsx
packages/core/src/canvas/ViewMarker.tsx
packages/core/src/canvas/accentColor.ts
packages/core/src/canvas/adapterDerivedPath.ts
packages/core/src/canvas/adapterPickSource.ts
packages/core/src/canvas/affordanceAt.ts
packages/core/src/canvas/ambientContributions.tsx
packages/core/src/canvas/bestHitPicker.ts
packages/core/src/canvas/buildSceneLayer.ts

<!-- done: 1 findings, files read: 20 -->
