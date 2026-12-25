## A retained view API throws when an optional capability is removed
- where: packages/core/src/canvas/deps/view.ts:68 (useViewDepSource)
- scenario: Hold the returned ViewApi with recenter wired, then rerender the host without recenter and invoke the retained API's recenter. The member still exists and the forwarder calls undefined. Callers retaining an API across a render should be able to test the capability or safely invoke the old method. The same issue affects the other optional forwarders.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: memoized presence combined with live unchecked invocation
- confidence: sure

## A swap across container frames solves linked paths against the old parent
- where: packages/core/src/canvas/deps/pathEditCommits.ts:140 (transformOthers)
- scenario: Swap two path marks in different translated or rotated groups while a third path is constrained to one of them. The swap records the moved mark's pose in its destination parent's coordinates. Although writtenBy also reports the destination parent, nodeFramesOf walks the original tree and composes the new local pose through the old parent. The linked-path solver receives the wrong world path and can move the third path to the wrong place or leave the link broken.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/nodeFrame.ts, packages/core/src/interactions/actions/poseFrame.ts
- size: design
- cause: staged pose projected through committed parent hierarchy
- confidence: sure

## Keyboard context menus use the root camera when invoked in a secondary view
- where: packages/core/src/canvas/deps/surface.ts:22 (useSurfaceDepSources)
- scenario: Focus a CanvasView whose camera is panned relative to the root and open the context menu with Shift+F10. The action takes its world anchor from the routed view and projects it through the inherited worldToClient dep, which always uses the root camera and canvas coordinates. The menu opens away from the selected mark or the secondary view's center.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/useViewOwnDeps.ts
- size: function
- cause: world-to-client projection lacks routed view coordinates
- confidence: sure

## One action registry change reaches devtools twice
- where: packages/core/src/canvas/deps/inspection.ts:110 (useCanvasInspection)
- scenario: With devtools attached to a SceneCanvas, register or tune an action. Inspection emits a registry event and subscribeInspection separately subscribes to the same action registry, so the devtools area listener receives two notifications for the same change.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/canvasSubscribe.ts
- size: line
- cause: overlapping action registry subscriptions
- confidence: sure

## Files read

packages/core/src/canvas/deps/insertSite.ts
packages/core/src/canvas/deps/inspection.ts
packages/core/src/canvas/deps/kitSettings.ts
packages/core/src/canvas/deps/layout.ts
packages/core/src/canvas/deps/modeDefaultTool.ts
packages/core/src/canvas/deps/nodeAtPoint.ts
packages/core/src/canvas/deps/operands.ts
packages/core/src/canvas/deps/pathEditCommits.ts
packages/core/src/canvas/deps/pathLeaf.ts
packages/core/src/canvas/deps/poseDescriptor.ts
packages/core/src/canvas/deps/previewPaths.ts
packages/core/src/canvas/deps/selectionSnapshot.ts
packages/core/src/canvas/deps/snap.ts
packages/core/src/canvas/deps/surface.ts
packages/core/src/canvas/deps/transformFollowers.ts
packages/core/src/canvas/deps/view.ts

<!-- done: 4 findings, files read: 16 -->
