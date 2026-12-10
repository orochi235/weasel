## CompoundPathsDemo names and depicts a trademarked character ("Hamburglar") on the published site
- where: apps/site/demos/CompoundPathsDemo.tsx:62 (hamburglar), also INITIAL id 'hamburglar' (line 125) and the story text in the `<aside>` (title and paragraphs)
- scenario: the site ships a demo shape named for McDonald's Hamburglar (a hat and a cape) and a story that features the character by name. That is a recreation of an existing trademarked character in a published artifact. It should be an original character with an original name.
- evidence: read
- severity: medium
- fix: apps/site/demos/CompoundPathsDemo.tsx, plus any spec or test that selects the node by id `hamburglar` (grep the site's e2e and visual specs)
- size: function
- cause: borrowed character in demo content
- confidence: sure

## The duck's eye fills solid instead of punching out, because the duck path keeps the default nonzero fill rule
- where: apps/site/demos/CompoundPathsDemo.tsx:36 (duck)
- scenario: the comment says the eye is "a small inner subpath" of the head, the same device `ghost()` uses for its eye holes. But `ghost()` sets `setFillRule('evenodd')` and `duck()` builds its path through `polygonFromPoints` and `joinPaths` with no fill rule. The eye square (95,-35)→(102,-35)→(102,-28)→(95,-28) and the head (70,-50)→(110,-55)→(130,-30)… both wind clockwise in y-down space. Under nonzero the eye fills yellow like the head and shows only as its 1.5px stroke outline. It should be a hole, or the comment should stop claiming it is one.
- evidence: read
- severity: low
- size: line
- cause: missing evenodd fill rule
- confidence: likely

## Files read
apps/site/demos/ClockDemo.module.css
apps/site/demos/ClockDemo.tsx
apps/site/demos/ClothWarpLabDemo.tsx
apps/site/demos/ColorMatrixDemo.module.css
apps/site/demos/ColorMatrixDemo.tsx
apps/site/demos/CompoundPathsDemo.module.css
apps/site/demos/CompoundPathsDemo.tsx
apps/site/demos/ContextMenuDemo.tsx
apps/site/demos/CursorDemo.module.css
apps/site/demos/CursorDemo.tsx
apps/site/demos/CurvatureCombLabDemo.tsx
apps/site/demos/CurveLabDemo.tsx
apps/site/demos/CustomShaderDemo.module.css
apps/site/demos/CustomShaderDemo.tsx
apps/site/demos/D3SortableDemo.tsx
apps/site/demos/DebugOverlayDemo.tsx
apps/site/demos/DemoStage.tsx
apps/site/demos/DevtoolsDemo.module.css
apps/site/demos/DevtoolsDemo.tsx
apps/site/demos/DiagramClustersDemo.tsx
apps/site/demos/DiagramDataDemo.tsx
apps/site/demos/DiagramDrawOnDemo.tsx
apps/site/demos/DiagramDropDemo.module.css
apps/site/demos/DiagramDropDemo.tsx
apps/site/demos/DiagramEdgesDemo.tsx
apps/site/demos/DiagramElkDemo.tsx
apps/site/demos/DiagramLayoutDemo.tsx
apps/site/demos/DiagramLiveDemo.tsx

<!-- done: 2 findings, files read: 28 -->
