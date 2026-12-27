## The stylesheet runner skips client-only branches of app plugin hooks
- where: packages/prefs/src/schemaModule.ts:99 (clientLikeEnvironment)
- scenario: A Vite app plugin branches on `this.environment.name === 'client'` in its transform hook and substitutes a constant used in a pref default. The app gets the transformed constant, while the stylesheet evaluates the untransformed module or fails on the unresolved constant because the copied hook runs in the environment named `inline`. The sheet should use the same transformation as the app client.
- evidence: read
- severity: medium
- fix: packages/prefs/src/appPlugins.ts
- size: design
- cause: client hooks run with a synthetic server environment
- confidence: sure

## Selection reset drops the leaf supplied with a row's reset target
- where: packages/prefs/src/sources/selectionSource.ts:65 (createSelectionSource)
- scenario: A surface renders an alias target at a path the selection source also knows under a different leaf definition. It calls the documented `reset([{ path, leaf }])` with the row's leaf. The selection source strips the leaf and replans by string, so it uses the other leaf's reset value or skips the reset. The reset plan passed to the host should retain the row's leaf and its stored reset value.
- evidence: read
- severity: medium
- size: function
- cause: reset targets reduced to bare paths
- confidence: sure

## Writing back a store's own scope loses explicitly empty options
- where: packages/prefs/src/storeWrites.ts:130 (prefWrites.set)
- scenario: A clearable enum scoped by light and dark has an explicitly cleared light option and a shared `regular` value. The scoped choice binding produces this state when the light choice is deselected. `store.scope(path)` returns an own light member with value `undefined`. Passing that scope back to `store.set(path, scope)` drops the own member, so light starts reading `regular`. Passing a whole scope should preserve the distinction between an absent member and an own member held empty.
- evidence: read
- severity: medium
- size: function
- cause: whole-scope writes prune decoded empty members before encoding
- confidence: sure

## Selection readings ignore the leaf supplied by an alias row
- where: packages/prefs/src/sources/selectionSource.ts:47 (createSelectionSource)
- scenario: A surface reads an alias row via `source.valueAt(path, aliasTargetLeaf)` while the source's schema holds a different leaf at that path. If the target holds nothing and the two leaves have different defaults, the default `shown` derives the reading from the source's leaf. The documented second argument should determine how that row's value is read.
- evidence: read
- severity: medium
- size: function
- cause: valueAt discards the supplied leaf
- confidence: sure

## The stylesheet runner can take a schema's server branch
- where: packages/prefs/src/schemaModule.ts:87 (clientLikeEnvironment)
- scenario: A shared schema module uses `import.meta.env.SSR ? 24 : 12` for a pref default. Vite supplies `SSR` from the environment's consumer. The inline runner is configured as a server and appDefines only copies entries from the top-level config's env and define objects, so the schema takes the server branch in the runner and the client branch in the app. The generated CSS should carry the client default of 12.
- evidence: read
- severity: medium
- size: line
- cause: client SSR flag is not supplied to the server runner
- confidence: likely

## A runner that fails to initialize bypasses environment cleanup
- where: packages/prefs/src/schemaModule.ts:122 (importSchemaModule)
- scenario: An app plugin returns an environment-specific plugin whose buildStart hook allocates a handle before a later initialization hook rejects. The initialization rejection escapes before the try/finally, so the runner skips close and the hooks and handles owned by that environment can survive a failed stylesheet build. Initialization failures should release the same environment as import failures.
- evidence: read
- severity: low
- size: line
- cause: environment initialization outside cleanup block
- confidence: likely

## Scoped width fields apply a coordinate offset to a length
- where: packages/prefs/src/scopedUnit.ts:43 (prefLeafInUnitScopes)
- scenario: A stroke width leaf declares `measure: 'length'`, as in the object-field example in scopedUnit.test.ts. Place it inside a UnitScope with boundary scale `{ factor: 2, offset: 10 }`. A stored width of 4 displays as -3, and typing a width of 2 stores 14. Quantity's length conversion gives a width of 2 and stores 4. The coordinate offset belongs to positions, while the width uses only the boundary factor.
- evidence: read
- severity: medium
- size: design
- cause: one affine conversion serves both positions and lengths
- confidence: sure

## A selection reset can mistake a stored encoding for the displayed default
- where: packages/prefs/src/sources/selectionSource.ts:60 (createSelectionSource.isAtReset)
- scenario: A boolean leaf defaults to false. Its encoding reads absence as false and reads a stored false as true, with write(true) returning false. A selection source using its default shown function receives a target with stored false. isAtReset compares the stored false to the display default false, so it suppresses the reset and never removes the field even though the control is on. Reset eligibility should distinguish the stored encoding from the decoded value.
- evidence: read
- severity: medium
- size: function
- cause: stored value compared to a decoded default
- confidence: sure

## Integer-like child keys ignore the stored group order
- where: packages/prefs/src/order.ts:31 (orderPrefGroup)
- scenario: A settings group has children keyed `1` and `2`, such as two numbered presets. Pass `{ '': ['2', '1'] }` as its stored order. resolveOrder produces the requested order, but putting the keys back into a regular object makes subsequent Object.keys and Object.entries walks draw `1` before `2`. The saved order should govern both rows.
- evidence: read
- severity: low
- size: design
- cause: object enumeration sorts integer-like properties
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

<!-- done: 9 findings, files read: 26 -->
