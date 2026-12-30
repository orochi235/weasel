## Insert can still write to the previous scene after a canvas switches documents
- where: packages/editing/src/presets/insert.ts:18 (insertPreset)
- scenario: Keep a mounted canvas with the rect tool and replace its scene and adapter. On the first committed render for the new document, drawing a rectangle can use the previous document's insert dep. Replacing just the current rect factory has the same lag, so the next insert can use the old factory.
- evidence: read — InsertDeps reads canvas.scene(), canvas.adapter(), and canvas.insertNodeFactories() during render. Those getters in usePresetBuilds read useLatest refs from the previous commit. useInsertDepSource captures the scene and adapter in its memoized dep and stores the factories it received. PresetComponents keeps the component mounted under a key based on its component type.
- severity: medium
- fix: packages/editing/src/deps/presetDeps.tsx, packages/editing/src/deps/insert.ts, packages/core/src/canvas/SceneCanvas/PresetComponents.tsx
- size: design
- cause: committed event getters read during render
- confidence: sure

## Marquee and lasso can use the previous scene or selection after a prop change
- where: packages/editing/src/presets/tools.ts:28 (selectToolsOfferedPreset)
- scenario: Replace the selection prop with a new SelectionApi while keeping the canvas mounted. Clicking picks into the current selection, but a marquee or lasso can still write into the old selection until another render. A scene replacement can likewise make the region hit test walk the previous document.
- evidence: read — RegionSelectDeps reads canvas.scene(), canvas.selection(), canvas.poseDescriptor(), and pick.alphaOf() during render. The build context reads the previous committed source at that point. useAreaSelectDepSource and useLassoSelectDepSource publish the values received from that render. Select's pointer action reads the current selection through its action deps.
- severity: medium
- fix: packages/editing/src/deps/presetDeps.tsx, packages/editing/src/deps/areaSelect.ts, packages/editing/src/deps/lassoSelect.ts, packages/core/src/canvas/SceneCanvas/PresetComponents.tsx
- size: design
- cause: committed event getters read during render
- confidence: sure

## Pathfinder can resolve selected IDs against the previous document
- where: packages/editing/src/presets/booleans.ts:9 (booleansPreset)
- scenario: Switch a mounted canvas from one document to another with Pathfinder enabled and operands from the new document. A Union can be disabled despite two valid new paths, or resolve against the old paths if the documents reuse IDs. Pathfinder should resolve the same document the action receives.
- evidence: read — BooleansDeps constructs the adapter from canvas.scene(), canvas.adapter(), and canvas.poseDescriptor() during render. These getters in usePresetBuilds read the previous committed source. useBooleansAdapterDepSource publishes the resulting adapter, and the Pathfinder action resolves entries through it while independently reading deps.scene.
- severity: medium
- fix: packages/editing/src/deps/presetDeps.tsx, packages/editing/src/deps/booleans.ts, packages/core/src/canvas/SceneCanvas/PresetComponents.tsx
- size: design
- cause: committed event getters read during render
- confidence: sure

## Group entry can follow an old Select press after a switch to Lasso
- where: packages/editing/src/presets/select.ts:18 (selectPreset.build)
- scenario: In a canvas using the Select preset, click a child of group A with Select. Switch to Lasso, then bring group B in front of A at that point using the layer order or a scene edit. Double-click the same spot with Lasso active. Group entry can enter A even though the live picker finds B and Lasso made no Select press record.
- evidence: read — selectPreset.build supplies the live picker only as a fallback to createGroupEntryContribution. createEnterGroupAction first looks up pressRecords.at, which matches the last Select press by selection API, coordinates, and view ID. The record has no press identity or expiry. Lasso has the node.select capability and binds a drag only, so the ambient double-click is eligible and neither Lasso press replaces the record.
- severity: low
- fix: packages/editing/src/actions/group/enterGroup.ts, packages/editing/src/tools/select/pressRecords.ts, packages/editing/src/tools/select/selectPick.ts, packages/editing/src/tools/select/selectDeep.ts
- size: design
- cause: press record lacks a gesture identity
- confidence: sure

## Files read

packages/editing/src/presets/arrange.ts
packages/editing/src/presets/booleans.ts
packages/editing/src/presets/composites.ts
packages/editing/src/presets/edit.ts
packages/editing/src/presets/groupBox.ts
packages/editing/src/presets/ingest.ts
packages/editing/src/presets/insert.ts
packages/editing/src/presets/pathfinder.ts
packages/editing/src/presets/select.ts
packages/editing/src/presets/selection.ts
packages/editing/src/presets/selectionChrome.ts
packages/editing/src/presets/tools.ts
packages/editing/src/presets/transform.ts

<!-- done: 4 findings, files read: 13 -->
