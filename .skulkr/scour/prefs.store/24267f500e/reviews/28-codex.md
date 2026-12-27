## The stylesheet importer skips the app's module plugins
- where: packages/prefs/src/schemaModule.ts:72 (clientLikeEnvironment)
- scenario: A Vite app supplies its schema with a static import from a virtual module registered by an app plugin. The app resolves the import, but loading virtual:weasel-prefs.css fails to resolve it because the schema runner registers only its file tracker. A schema loaded through the documented client-like path should see the app's module resolution and transforms.
- evidence: read
- severity: medium
- fix: packages/prefs/src/schemaModule.ts
- size: design
- cause: app plugin pipeline omitted
- confidence: sure

## An alias group reset can write over a target already at its default
- where: packages/prefs/src/sources/policy.ts:22 (sourceResetPlan)
- scenario: A layout declares a numeric size defaulting to 20 and a separate group with an alias pointing to the overlay's size, which defaults to 10. With size absent in the values map, resetting that group compares the overlay's reset target of 10 against 20 supplied by createValuesSource from the layout, and writes an unnecessary 10. An absent overlay value already reads as its own default of 10. The path-only read loses the schema the alias resolved against.
- evidence: read
- severity: low
- fix: packages/prefs/src/sources/policy.ts, packages/prefs/src/sources/valuesSource.ts
- size: design
- cause: target schema lost when reading reset state
- confidence: likely

## A write from a batch subscriber can deliver a stale value to later subscribers
- where: packages/prefs/src/store.ts:159 (createTeller)
- scenario: Subscribe A and then B. Batch a write of density 100. When A hears 100, it normalizes the preference by writing 96. The nested notification reaches B with 96, then the outer notification reaches B with 100. Consumers applying change payloads end at 100 while get returns 96. The storage emitter orders reentrant writes, but the store's batch announcement starts outside that emitter.
- evidence: read
- severity: medium
- fix: packages/prefs/src/store.ts
- size: function
- cause: reentrant store notification delivery
- confidence: sure

## The choice binding promises option-local deselection for a shared member
- where: packages/prefs/src/prefBindings.ts:96 (usePrefChoice)
- scenario: A clearable size choice is scoped by mode, with a closed override list naming only light. Dark and system share size 8. In dark, deselect size. Both become empty, as the closed-list write policy requires. The binding's documented promise to clear the selected option alone is wrong for this supported schema and can lead a caller to offer a per-option destructive action where the edit affects the shared member.
- evidence: read
- severity: medium
- fix: packages/prefs/src/prefBindings.ts
- size: line
- cause: documentation omits closed-list sharing
- confidence: sure

## The choice binding can type a nullable encoded selection as a string
- where: packages/prefs/src/prefBindings.ts:25 (PrefChoiceValue)
- scenario: Declare a reusable leaf as PrefEnum & { default: 'regular' }, with an encoding whose read returns undefined for the default's stored representation. Put it in a concretely keyed schema and open an empty store. The required default excludes undefined, and the optional encoding fails the conditional requiring that property, so a caller can call value.toUpperCase() on the inferred string. The hook returns null, as the existing encoded weight test expects for that runtime behavior.
- evidence: read
- severity: low
- fix: packages/prefs/src/prefBindings.ts
- size: design
- cause: optional encoding omitted from nullability check
- confidence: sure

## Rebuilding the stylesheet reuses old CommonJS exports
- where: packages/prefs/src/schemaModule.ts:100 (importSchemaModule)
- scenario: Use a CommonJS dependency to provide a schema default, as in the common-gap Vite test, then edit its entry from 14 to 18 during dev. Even if the watcher triggers a fresh sheet build, the new runner externalizes the same file URL and Node reuses the cached module. A helper reached by that entry's require also bypasses the import tracker entirely. Both edits should be reflected in the regenerated CSS.
- evidence: read
- severity: medium
- fix: packages/prefs/src/schemaModule.ts
- size: design
- cause: external module cache and dependency graph outside the runner
- confidence: sure

## A unit scope's position offset shifts displayed widths and padding
- where: packages/prefs/src/scopedUnit.ts:43 (prefLeafInUnitScopes)
- scenario: Inspect the built-in pose.width or text padding field in a nested unit scope with factor 2 and offset 10. A stored width of 20 displays as 5, and entering width 10 stores 30. The quantity contract applies a scope offset to a position and only its factor to a size, so the width should display as 10 and entering 10 should keep it at 20.
- evidence: read
- severity: medium
- fix: packages/prefs/src/scopedUnit.ts, packages/prefs-kernel/src/number.ts, packages/core/src/canvas/SceneCanvas/defaultNodeProperties.ts
- size: design
- cause: positions and lengths share the affine conversion
- confidence: sure

## Store writes mistake unscoped object values for selector scopes
- where: packages/prefs/src/storeWrites.ts:125 (prefWrites.set)
- scenario: Declare an unscoped object preference with string field $by and object field $in for an app's grouping configuration. Setting { $by: 'author', $in: { name: 'Alice' } } typechecks against the object leaf. The store interprets it as a split value, warns that author is an unknown selector and keeps the preceding value. The condition reader preserves this shape as an ordinary value for an unscoped object. Persisted stamped objects of the same shape also enter the store's scope parser on read.
- evidence: read
- severity: medium
- fix: packages/prefs/src/storeWrites.ts, packages/prefs/src/leafRecord.ts, packages/prefs/src/stamp.ts, packages/prefs/src/snapshot.ts
- size: design
- cause: scope dispatch ignores the leaf's value schema
- confidence: sure

## Late-read replay can flatten a legacy scope under the wrong selection
- where: packages/prefs/src/storeWrites.ts:144 (prefWrites.set)
- scenario: A store unable to read initially has gap now declared by mode, and backing storage will later supply an older gap split by density with compact 4 and roomy 8. With global density compact, write gap for light with explicit at { mode: 'light', density: 'compact' }. Change global density to roomy and write gap again with the same at. Both edits get the same key and storage replays only the second. It flattens the legacy scope to 8 for untouched modes, although the first edit would have established 4 as their shared value and the second would have changed only light.
- evidence: read
- severity: medium
- fix: packages/prefs/src/storeWrites.ts
- size: function
- cause: replay key omits selection used for legacy conversion
- confidence: sure

## One pending partner can block a different neighboring pair
- where: packages/prefs/src/pair.ts:45 (runEnd)
- scenario: Render siblings A, B, D, C. A names B then C as partners, and B names D. A and B join, but the next expected entry is C, so D starts a separate row and B's own neighboring pair with D is lost. Even if C cannot join because of its position, the adjacent A-to-B-to-D chain should still form one row.
- evidence: read
- severity: low
- fix: packages/prefs/src/pair.ts
- size: function
- cause: pending partner order masks another leaf's immediate neighbor
- confidence: likely

## A browser ESM side-effect dependency can be sent to Node as CommonJS
- where: packages/prefs/src/schemaModule.ts:17 (isCommonJs)
- scenario: A Vite schema imports an installed package's browser entry for its side effects. Its package is type module and its entry initializes a registry using import.meta.env.VITE_THEME, with no static imports or exports. The AST heuristic calls it CommonJS and hands the original file to Node. Node evaluates it without Vite's env substitutions, so a schema that works in the client fails or sees a different registry while building the sheet.
- evidence: read
- severity: low
- fix: packages/prefs/src/schemaModule.ts
- size: function
- cause: module format inferred solely from import and export declarations
- confidence: sure

## A hold redirects storage operations to a detached cache
- where: packages/prefs/src/store.ts:277 (createPrefsStore)
- scenario: Open with storage temporarily unreadable, take a hold, and call whenRead while the hold is active. Restore storage and release the hold. The pending promise never settles because it came from the closed detached cache, even though the persistent cache has read successfully. Also, on a normally opened store, queue a debounced write before taking a hold, then flush during the hold. The detached cache reports true before that write reaches the adapter. Storage readiness and flushing pre-hold writes should follow the persistent cache across a hold.
- evidence: read
- severity: medium
- fix: packages/prefs/src/store.ts
- size: function
- cause: storage readiness follows the temporary value cache
- confidence: sure

## An earlier handled import error can be blamed for a later schema failure
- where: packages/prefs/src/schemaModule.ts:118 (importSchemaModule)
- scenario: A schema tries to import an optional theme module and catches its initialization error, then throws its own error while building the schema. The stylesheet error reports that the optional module threw the schema's later error message, because the evaluator keeps the first failed module for the entire import. The diagnostic should attribute the error that actually aborted the stylesheet to its source.
- evidence: read
- severity: low
- fix: packages/prefs/src/schemaModule.ts
- size: function
- cause: failure attribution is shared across unrelated errors
- confidence: sure

## Store reads can return encoded leaves' defaults outside their declared value type
- where: packages/prefs/src/store.ts:243 (createPrefsStore)
- scenario: Use the encoded weight enum from prefBindings.test.tsx, whose default is 'regular' and whose writer returns 400 or 700. On an empty store, store.get('weight').toFixed() typechecks because the get result is inferred from the numeric encoding, but the snapshot supplies the string 'regular' and the call throws. The read contract must account for the schema fallback as well as the encoding's stored form.
- evidence: read
- severity: medium
- fix: packages/prefs/src/store.ts, packages/prefs-kernel/src/paths.ts
- size: design
- cause: read type models stored writes but excludes fallback values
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

<!-- done: 14 findings, files read: 26 -->
