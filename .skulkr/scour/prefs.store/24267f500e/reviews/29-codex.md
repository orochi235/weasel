## A scoped encoded control can revert to its shared value after an edit
- where: packages/prefs/src/prefBindings.ts:78 (usePrefToggle), packages/prefs/src/prefBindings.ts:94 (usePrefChoice)
- scenario: A scoped boolean defaults to off, reads absence as off, and encodes off as undefined and on as an explicit value. Write on while the scope reads its shared member, then select an overriding option and turn it off. The binding passes undefined, which removes the option's member and exposes shared on again. A choice whose default encodes to absence has the same problem when selecting that default. The encoding and default agree. The edit needs to pin absence for the option, as scoped deselection already does.
- evidence: read
- severity: medium
- fix: packages/prefs/src/prefBindings.ts
- size: function
- cause: encoded absence passed as an option deletion
- confidence: sure

## Selection reset discards the leaf explicitly supplied by a row
- where: packages/prefs/src/sources/selectionSource.ts:64 (createSelectionSource)
- scenario: Call the public reset API with a row target containing its path and a leaf with a different default from the source's leaf at the same path, as allowed for alias targets. The selection source turns the target into a string and plans the reset with the source leaf, so it can write the wrong default or skip the reset. The supplied row leaf should reach the reset planner.
- evidence: read
- severity: medium
- fix: packages/prefs/src/sources/selectionSource.ts, packages/prefs/src/sources/policy.ts
- size: design
- cause: reset targets reduced to paths
- confidence: sure

## Reset can mistake a nondefault encoded value for the default
- where: packages/prefs/src/sources/selectionSource.ts:56 (createSelectionSource), packages/prefs/src/sources/valuesSource.ts:64 (createValuesSource)
- scenario: Use a boolean toggle for visibility backed by a hidden flag. The leaf defaults to true, reads an absent flag as visible, and encodes invisible as a stored true flag. With that flag set, the selection source's default reader and the values source pass true as the value to the reset predicate. It equals the leaf's displayed default, so reset leaves the flag set and the control stays off. Reset should remove the flag.
- evidence: read
- severity: medium
- fix: packages/prefs/src/sources/selectionSource.ts, packages/prefs/src/sources/valuesSource.ts, packages/prefs/src/autoReset.ts
- size: design
- cause: stored value compared to displayed default
- confidence: sure

## Setting a scope read from the store loses explicitly empty options
- where: packages/prefs/src/storeWrites.ts:130 (prefWrites)
- scenario: A clearable paint has an explicitly empty light option and a red shared value, as in the empty-paint scope case in store.scopeStored.test.ts. Read that scope with store.scope and use it to replace the same leaf's scope. The snapshot returns an own light member whose value is undefined. The replacement encodes infinity and deletes undefined members, so light now shows red. Replacing with the scope the store just returned should preserve the empty option.
- evidence: read
- severity: medium
- fix: packages/prefs/src/storeWrites.ts
- size: function
- cause: repaired empty members discarded during scope replacement
- confidence: sure

## Schema stylesheet loading sends client plugin hooks through a server environment
- where: packages/prefs/src/schemaModule.ts:86 (clientLikeEnvironment)
- scenario: A Vite plugin supplies a virtual module for the client and branches in its resolveId or load hook on this.environment.name, returning the browser configuration for client and another value for a server environment. The stylesheet loader copies the hooks into an environment named inline with consumer server. A schema importing the module therefore produces different CSS defaults from the schema the app loads, or fails to load it if the hook only handles client.
- evidence: read
- severity: medium
- fix: packages/prefs/src/schemaModule.ts, packages/prefs/src/appPlugins.ts
- size: design
- cause: client hooks run with server hook context
- confidence: sure

## A stylesheet runner can escape cleanup when initialization fails
- where: packages/prefs/src/schemaModule.ts:122 (importSchemaModule)
- scenario: An environment-specific plugin starts a resource in buildStart and another plugin rejects initialization, for example after its startup input fails to load. A plugin instance created for the stylesheet environment retains its lifecycle hooks. The init rejection occurs before the try/finally, so environment.close is skipped and the resource stays open. Further stylesheet loads can create and abandon more environments.
- evidence: read
- severity: low
- fix: packages/prefs/src/schemaModule.ts
- size: line
- cause: runner initialization outside cleanup block
- confidence: likely

## Late-read replay drops a scoped edit that a later clear depends on
- where: packages/prefs/src/storeWrites.ts:143 (prefWrites)
- scenario: Storage opens unread. A clearable number's closed mode list proposes a dark value split by density, with compact 2 and roomy 4. Under dark and compact, set it to 7, then clear it with undefined. The first edit materializes the nested proposal as an override, and the second clears compact while retaining roomy 4. When the first read lands and finds no record for the leaf, both edits have the same replay key and the cache replays only the clear. There is then no own nested override to clear, so compact returns to the proposed 2. The pre-read result and its persisted replay should agree when storage adds no data.
- evidence: read
- severity: medium
- fix: packages/prefs/src/storeWrites.ts, packages/storage/src/localWrites.ts
- size: design
- cause: replay coalesces a set and a state-dependent clear
- confidence: sure

## A selector name that also names an option makes axis selection throw
- where: packages/prefs/src/weightAxes.ts:27 (createWeightAxes)
- scenario: A host admits two selectors, layout and layout.mode. Layout has an option named mode, and layout.mode has an option named compact. Pass those option lists to createWeightAxes and animate the axes for the selector "layout.mode". Animator sees both the full axis name for layout's mode option and the path prefix for layout.mode's compact option, and throws for the ambiguity. The helper promises that naming a selector reaches its own axes even with dots in the names.
- evidence: read
- severity: low
- fix: packages/prefs/src/weightAxes.ts, packages/animator/src/axisNames.ts
- size: design
- cause: selector prefixes and full axis names share an ambiguous spelling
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

<!-- done: 8 findings, files read: 26 -->
