## The stylesheet loader drops the app's Vite resolver and transform plugins
- where: packages/prefs/src/schemaModule.ts:81 (clientLikeEnvironment)
- scenario: A schema imports defaults from a virtual module supplied by an app Vite plugin. The app can load the schema, but importing the generated stylesheet fails because the schema runner installs only its file-tracking plugin, so no plugin resolves or loads the virtual module.
- evidence: read
- severity: medium
- size: design
- cause: client plugin pipeline omitted from the schema runner
- confidence: sure

## Resetting an alias row can reset the target of a different alias
- where: packages/prefs/src/sources/policy.ts:32 (sourceResetPlan)
- scenario: The overlay schema holds boolean leaves view.grid and view.snap. A layout alias named grid points to view.grid, and the layout also has an alias at view.grid pointing to view.snap. The grid row reads the overlay's view.grid through sourceRootAt. Its row reset requests view.grid, but sourceResetPlan finds the layout alias there and resets view.snap instead.
- evidence: read
- severity: medium
- fix: packages/prefs/src/sources/policy.ts, packages/ui/src/components/Prefs/reset.tsx
- size: design
- cause: resolved target and layout alias share the same reset address
- confidence: sure

## A held scoped value depends on where its selector appears in the input object
- where: packages/prefs/src/store.ts:287 (createPrefsStore, hold)
- scenario: A store starts in dark mode and gap is split by mode. Calling hold({ gap: 10, mode: 'light' }) writes the gap under dark and then switches to light, where gap still reads its old value. Calling hold({ mode: 'light', gap: 10 }) makes both held values visible. A map of held leaf values should show the supplied gap under the supplied mode regardless of property order.
- evidence: read
- severity: medium
- size: function
- cause: scoped writes read the selector before all held selector values are applied
- confidence: sure

## Rebuilding the stylesheet reuses stale CommonJS schema inputs
- where: packages/prefs/src/schemaModule.ts:104 (importSchemaModule)
- scenario: A Vite dev app imports a local defaults.cjs from its preference schema. Changing the module's exported gap triggers a sheet rebuild because trackFiles recorded the path, but the rebuilt runner imports the same external file URL through Node, which still serves the first CommonJS evaluation. Reloading the page still shows the old generated CSS until the server restarts.
- evidence: read
- severity: medium
- size: design
- cause: external module evaluation survives disposal of the Vite schema runner
- confidence: sure

## Scoped width and padding fields apply the coordinate origin to lengths
- where: packages/prefs/src/scopedUnit.ts:43 (prefLeafInUnitScopes)
- scenario: Put a scene node in a unit scope with factor 2 and offset 10. Its stock Width field, which is marked measure: 'length', shows a world width of 20 as 5 and stores 30 when the user types 10. A width of 20 should show as 10, since only the factor converts a length. The same origin offset is necessary for the stock X field, which currently has the same measure flag.
- evidence: read
- severity: medium
- fix: packages/prefs/src/scopedUnit.ts, packages/prefs-kernel/src/number.ts, packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts
- size: design
- cause: one measure flag uses the position conversion for both positions and sizes
- confidence: sure

## Files read

packages/prefs/src/open.ts
packages/prefs/src/order.ts
packages/prefs/src/pair.ts
packages/prefs/src/prefBindings.ts
packages/prefs/src/react.ts
packages/prefs/src/repairedOverrides.ts
packages/prefs/src/schemaModule.ts
packages/prefs/src/scopedUnit.ts
packages/prefs/src/selectors.ts
packages/prefs/src/snapshot.ts
packages/prefs/src/sources/policy.ts
packages/prefs/src/sources/prefsSource.ts
packages/prefs/src/sources/selectionSource.ts
packages/prefs/src/sources/valuesSource.ts
packages/prefs/src/splitCheck.ts
packages/prefs/src/stamp.ts
packages/prefs/src/store.auto.fixture.ts
packages/prefs/src/store.ts
packages/prefs/src/storeWrites.ts
packages/prefs/src/tabRuns.ts
packages/prefs/src/tags.ts
packages/prefs/src/testing/editAssetSet.ts
packages/prefs/src/type.ts
packages/prefs/src/usePrefsStore.ts
packages/prefs/src/vite.ts
packages/prefs/src/weightAxes.ts

<!-- done: 5 findings, files read: 26 -->
