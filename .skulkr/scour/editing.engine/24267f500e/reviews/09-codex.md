## SVG text with an XML stylesheet processing instruction is ignored
- where: packages/editing/src/ingest/svgHandler.ts:59 (sniffSvgText)
- scenario: Paste text/plain containing an XML declaration, an xml-stylesheet processing instruction, and an SVG root. The sniff stops at the processing instruction so the handler rejects valid SVG text that it could insert.
- evidence: read
- severity: low
- fix:
- size: function
- cause: incomplete XML prolog handling
- confidence: sure

## Native SVG drops start a second cascade on mixed-file drops
- where: packages/editing/src/ingest/svgHandler.ts:144 (kitSvgHandler.handle)
- scenario: Drop a PNG followed by an SVG with the documented ingestion.svg.unpack set to unpackSvgFiles. The PNG uses slot zero from ctx.items, and unpackSvgFiles starts its own index at zero, putting both files at the same center even though the preview offsets the SVG by 24 CSS pixels.
- evidence: read
- severity: medium
- fix: packages/svg/src/unpack/unpackFiles.ts
- size: function
- cause: unpack path uses handler-local file index
- confidence: sure

## Typed SVG strings carrying a Weasel payload bypass copied-node paste
- where: packages/editing/src/ingest/weaselJsonHandler.ts:63 (kitWeaselJsonHandler.match)
- scenario: Ingest an image/svg+xml or web image/svg+xml string containing the output of Draw's clipboard SVG export, with that flavor as the only carried item and clipboard paste enabled. The JSON handler never examines its metadata, so the SVG handler imports it as an image or generic SVG. The same bytes sent as text/plain restore the copied nodes.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: metadata detection tied to plain-text MIME
- confidence: sure

## Binding sweep skips build-only presets and preset tool actions
- where: packages/editing/src/integration/core/canvas/SceneCanvas/kitSweep.fixture.tsx:48 (isPreset)
- scenario: Give the sweep an exported FeaturePreset whose only role is build, which core supports in its presetBuild tests. The sweep never runs it. Even a recognized preset such as insert never has its toolActions visited by Sweep.preset. Existing standalone action exports can mask that omission until a preset supplies a private action.
- evidence: read
- severity: low
- fix:
- size: function
- cause: preset traversal recognizes and visits a subset of roles
- confidence: sure

## useSelection calls custom store subscriptions without their receiver
- where: packages/editing/src/selection/useSelection.ts:118 (useSelection)
- scenario: Supply a SelectionStore implemented as a class whose subscribe(listener) adds the listener to an instance field. It satisfies the documented store interface, but React calls the extracted method without the instance and mounting throws instead of subscribing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unbound method passed to React
- confidence: sure

## useSelection throws during server rendering
- where: packages/editing/src/selection/useSelection.ts:118 (useSelection)
- scenario: Server-render a component that calls the documented useSelection() hook, even with only its local store. React requires the third useSyncExternalStore argument on the server, so rendering throws instead of reading the initial selection.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing server snapshot getter
- confidence: sure

## Files read

packages/editing/src/deps/presetDeps.tsx
packages/editing/src/deps/resizePolicy.ts
packages/editing/src/deps/sceneLeaves.ts
packages/editing/src/engine.ts
packages/editing/src/engineStandardActions.ts
packages/editing/src/groups.ts
packages/editing/src/icons.gen.ts
packages/editing/src/icons.table.ts
packages/editing/src/index.ts
packages/editing/src/ingest/ghost.ts
packages/editing/src/ingest/imageHandler.ts
packages/editing/src/ingest/kitHandlers.ts
packages/editing/src/ingest/svgHandler.ts
packages/editing/src/ingest/weaselJsonHandler.ts
packages/editing/src/integration/core/canvas/SceneCanvas/kitActionParams.allow.ts
packages/editing/src/integration/core/canvas/SceneCanvas/kitSweep.fixture.tsx
packages/editing/src/integration/interactions/actions/pbt.fixture.ts
packages/editing/src/namedPresets.ts
packages/editing/src/presets.ts
packages/editing/src/selection/useSelection.ts
packages/editing/src/test-seams.ts
packages/editing/src/useStandardActions.ts

<!-- done: 6 findings, files read: 22 -->
