## LayoutDemo's pose ledger walks only one level below the roots, so a tile in a nested container drops out of it
- where: apps/site/demos/LayoutDemo.tsx:59 (LayoutDemo, `rows`)
- scenario: `LayoutsTakeDrops` lets any node with a layout (F, G, S) take a drop, and it doesn't check what is being dropped, so dragging container F onto G with the move tool reparents F under G. `rows` is `scene.roots.flatMap((r) => [r, ...scene.childrenOf(r)])`, so F's child f1 is now a grandchild of a root and disappears from the ledger (and from its `ld-pose-f1` test id), even though the comment says the ledger lists "every tile's committed world pose and parent, in or out of a container". It should walk the whole subtree.
- evidence: read (layout.scene.json holds containers F, G and S at the root, each with one child; `canDropInto` returns `scene.layoutOf(parent) != null` whatever the dragged node is)
- severity: low
- fix: apps/site/demos/LayoutDemo.tsx
- size: line
- cause: one-level flatMap instead of a subtree walk
- confidence: likely

## Files read
apps/site/demos/KeymapDemo.module.css
apps/site/demos/KeymapDemo.tsx
apps/site/demos/KitSettingsDemo.module.css
apps/site/demos/KitSettingsDemo.tsx
apps/site/demos/KneadLabDemo.tsx
apps/site/demos/LabLoupeDemo.tsx
apps/site/demos/LassoDemo.module.css
apps/site/demos/LassoDemo.tsx
apps/site/demos/LayerListDemo.module.css
apps/site/demos/LayerListDemo.tsx
apps/site/demos/LayeredCurveDemo.module.css
apps/site/demos/LayeredCurveDemo.tsx
apps/site/demos/LayoutDemo.module.css
apps/site/demos/LayoutDemo.tsx
apps/site/demos/LevelOfDetailDemo.tsx
apps/site/demos/Lines3dDemo.module.css
apps/site/demos/Lines3dDemo.tsx
apps/site/demos/LoupeDemo.module.css
apps/site/demos/LoupeDemo.tsx
apps/site/demos/LoupeModelDemo.module.css
apps/site/demos/LoupeModelDemo.tsx
apps/site/demos/MeasureLabDemo.module.css
apps/site/demos/MeasureLabDemo.tsx
apps/site/demos/MenuDemo.module.css

<!-- done: 1 findings, files read: 24 -->
