## A scoped enum can disagree with its own selector state
- where: packages/prefs/src/snapshot.ts:177 (selectionOf)
- scenario: First persist B split by C, then remove B's scope declaration and introduce A scoped by B, write A, and finally remove A's declaration so another pref can use A as a selector. The reader still accepts both old records. The first pass resolves A without B's selection and never revisits it. The final pass can expose A's B-specific option while a pref split by A uses A's fallback option. Reads with an empty at object can also expose the fallback instead of A's ordinary value.
- evidence: read
- severity: medium
- fix: packages/prefs/src/store.ts
- size: design
- cause: split selectors are evaluated in one pass against plain selectors only
- confidence: sure

## Writes during an asynchronous close can persist
- where: packages/prefs/src/store.ts:254 (createPrefsStore.close)
- scenario: Open directly with an asynchronous storage adapter, queue a write, call close(), then set another value while the first storage write is pending. The prefs store already reports closed and warns that the second write will stay in memory. The underlying cache is still writable and its close loop flushes the new write.
- evidence: read
- severity: medium
- fix: packages/storage/src/records.ts, packages/prefs/src/storeWrites.ts
- size: design
- cause: the store and its write queue close at different times
- confidence: sure

## Pinning an empty clearable Auto value restores the default
- where: packages/prefs/src/store.ts:201 (createPrefsStore.setAuto)
- scenario: A clearable number has default 12 and auto: { on: true } with no auto value. It reads undefined while auto. Calling setAuto(path, false) stores 12, even though the method promises to pin a clearable leaf reading nothing empty.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pinning falls back to the default for every undefined value
- confidence: sure

## Choice bindings can pass an undecodable stored value through as undefined
- where: packages/prefs/src/prefBindings.ts:29 (useShown)
- scenario: Bind a non-clearable encoded enum to a choice control and reopen with a stored representation that no longer matches an option. Enum repair passes encoded values through and the encoding API explicitly permits read() to return undefined for an unmatched value. The hook returns that undefined with a string type and can switch the choice control into uncontrolled mode.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the fallback runs before decoding and never sees a missing decoded option
- confidence: sure

## Pinning a scalar Auto value can change other options
- where: packages/prefs/src/store.ts:201 (createPrefsStore.setAuto)
- scenario: A number scoped by theme has auto: { on: true, value: 8 } and an override proposal of 20 for dark. With the selector on light, both modes read 8 while auto. setAuto(path, false) runs a light-only write, building a scope with shared value 8 and no dark member. Dark now reads its proposal of 20, so pinning changes a value the preference previously showed.
- evidence: read
- severity: medium
- fix: packages/prefs/src/storeWrites.ts
- size: function
- cause: pinning uses an option edit instead of preserving the entire auto value
- confidence: sure

## A failed hook open keeps the shared cache alive
- where: packages/prefs/src/usePrefsStore.ts:85 (acquire)
- scenario: Mount a valid schema and then render a second component with the same storage and prefix but a schema with a reserved key. prefLeaves throws before the cleanup microtask is registered, leaving a zero-holder entry in bySchema. When the valid component unmounts, the failed entry prevents closing the shared cache and its listeners. Repeated attempts with distinct invalid schema objects also retain those schemas.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a holder entry is installed before opening can succeed
- confidence: sure

## A failed final flush allows a remount to read stale storage
- where: packages/prefs/src/usePrefsStore.ts:75 (closeSharedOnceFlushed)
- scenario: After unmount, the final flush returns false for a queued write and the cache still has the edit. Teardown calls close, which starts another asynchronous flush, and immediately deletes the shared entry. A remount during that send opens over the old persisted value and no longer shares the pending edit, contrary to the function's remount guarantee.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the shared entry is discarded before the retry settles
- confidence: sure

## Resetting a layout group skips its alias rows
- where: packages/prefs/src/sources/policy.ts:26 (sourceResetPlan)
- scenario: A resettable group contains an alias to view.grid in the backing schema. The alias row shows an edited value and its own reset works when given view.grid. Resetting the group resolves just the layout group, then prefResets drops the alias as valueless without following its target. For an alias-only group the heading's reset appears disabled even when the row is edited.
- evidence: read
- severity: medium
- fix: packages/prefs/src/autoReset.ts
- size: function
- cause: group resets resolve schema fallback only at the starting path
- confidence: sure

## A failing schema import leaves its broken dependency outside the stylesheet watch
- where: packages/prefs/src/vite.ts:105 (buildSheet)
- scenario: The first stylesheet load imports prefs.ts, which imports look.ts containing an error. runnerImport rejects before returning its dependency list. The failure registers prefs.ts but omits look.ts, so saving the fix in look.ts does not give the virtual stylesheet the promised dependency update.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: dependencies are obtained only after a successful import
- confidence: likely

## An edited dependency can leave the initial stylesheet stale
- where: packages/prefs/src/vite.ts:105 (buildSheet)
- scenario: On the first build, a schema imports a dependency and then pauses at top-level await. A change notification for the dependency arrives after its old export was read and before runnerImport returns. Neither files nor sheet.read contains that dependency yet, so watchChange ignores the update and load can cache CSS built from the old export.
- evidence: read
- severity: low
- fix:
- size: design
- cause: in-flight imports do not expose their dependencies to invalidation
- confidence: likely

## JSON storage loses an infinite scalar accepted by an object leaf
- where: packages/prefs/src/storeWrites.ts:17 (encodeInfinity)
- scenario: An object leaf lifts a scalar width into { width } via fromScalar, and width is an endless number. Setting the leaf to Infinity is a valid scalar representation that reads as Infinity in memory when fromScalar accepts it. The encoder returns the scalar untouched, JSON writes null, and reopening either lifts a different value or falls back to the default.
- evidence: read
- severity: low
- fix:
- size: function
- cause: infinity encoding only visits fields of already expanded objects
- confidence: sure

## Hypothetical reads freeze a selector that still has a legacy scope
- where: packages/prefs/src/store.ts:212 (createPrefsStore.get)
- scenario: The mode enum still has a legacy scope by theme, with light selecting compact and dark selecting large. Ordinary reads on light return compact. Reading with at: { theme: "dark" } still returns compact for mode and still uses compact for preferences scoped by mode. values({ at }) does the same. The documented hypothetical selection needs to resolve mode under dark unless mode itself was explicitly overridden.
- evidence: read
- severity: medium
- fix: packages/prefs/src/snapshot.ts
- size: design
- cause: hypothetical overrides are applied to an already resolved selection
- confidence: sure

## A dotted selector can collide with another selector's axis name
- where: packages/prefs/src/weightAxes.ts:25 (createWeightAxes)
- scenario: Create axes for selectors look (option mode) and look.mode (option dark). Asking the animator to operate on selector look.mode matches the first axis's exact name and the second axis's path prefix, so axisIndexes throws. Both selectors can exist in one schema, and the explicit paths do not resolve this collision despite the documented selector naming guarantee.
- evidence: read
- severity: low
- fix: packages/animator/src/axisNames.ts
- size: design
- cause: full axis names and selector names share the same dotted notation
- confidence: sure

## A legacy value shaped like an empty marker can disable the whole store
- where: packages/prefs/src/stamp.ts:60 (isEmptyRecord)
- scenario: A legacy unstamped application map stores { $at: 100, $empty: true } as ordinary fields. Opening it with zero migrations classifies it as an empty marker from version 100. The version check disables persistence for every preference, and the map itself disappears from stored(). The legacy map has no record envelope and was valid data before empty pins existed.
- evidence: read
- severity: low
- fix: packages/prefs/src/migrate.ts, packages/prefs/src/snapshot.ts, packages/prefs/src/store.ts
- size: design
- cause: the marker format overlaps the legacy raw-value namespace
- confidence: sure

## Files read

packages/prefs/src/open.ts
packages/prefs/src/order.ts
packages/prefs/src/pair.ts
packages/prefs/src/prefBindings.ts
packages/prefs/src/react.ts
packages/prefs/src/scopedUnit.ts
packages/prefs/src/snapshot.ts
packages/prefs/src/sources/policy.ts
packages/prefs/src/sources/prefsSource.ts
packages/prefs/src/sources/selectionSource.ts
packages/prefs/src/sources/valuesSource.ts
packages/prefs/src/splitCheck.ts
packages/prefs/src/stamp.ts
packages/prefs/src/store.ts
packages/prefs/src/storeWrites.ts
packages/prefs/src/tabRuns.ts
packages/prefs/src/tags.ts
packages/prefs/src/testing/editAssetSet.ts
packages/prefs/src/type.ts
packages/prefs/src/usePrefsStore.ts
packages/prefs/src/vite.ts
packages/prefs/src/weightAxes.ts

<!-- done: 14 findings, files read: 22 -->
