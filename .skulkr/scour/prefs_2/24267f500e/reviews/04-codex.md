## Scoped units retain the display offset when the scope cancels it
- where: packages/prefs/src/scopedUnit.ts:25 (unitScopedPrefUnit)
- scenario: Display °F in a Celsius-based system where Fahrenheit has factor 5/9 and offset −160/9, and use a scope with factor 1 and offset +160/9. The computed world offset is zero, but spreading `own` retains −160/9, so a typed 32°F still stores zero instead of 160/9.
- evidence: read
- severity: low
- fix: packages/prefs/src/scopedUnit.ts
- size: line
- cause: inherited offset survives zero-offset composition
- confidence: sure

## Values source lets an AUTO write bypass the leaf's auto policy
- where: packages/prefs/src/sources/valuesSource.ts:49 (createValuesSource)
- scenario: Give the source an onAutoChange callback and a canAuto predicate that rejects a length leaf. setAuto(path, true) correctly leaves it pinned, but write(path, AUTO) calls the callback anyway and can clear the user's pinned value.
- evidence: read
- severity: medium
- fix: packages/prefs/src/sources/valuesSource.ts
- size: line
- cause: sentinel write bypasses autoAt guard
- confidence: sure

## Selection updates cannot read any target's sibling values
- where: packages/prefs/src/sources/selectionSource.ts:45 (createSelectionSource)
- scenario: Update each selected rectangle's width with a callback that derives it from the same rectangle's height. PrefsSource.update promises the containing object's fields, but the adapter calls fn with only prev, so a callback using height receives undefined on every target.
- evidence: read
- severity: medium
- fix: packages/prefs/src/sources/selectionSource.ts, packages/ui/src/components/PanelCells/panelSource.ts
- size: design
- cause: selection write callback drops sibling context
- confidence: sure

## Preference bindings pass encoded storage values straight to controls
- where: packages/prefs/src/prefBindings.ts:33 (usePrefToggle), packages/prefs/src/prefBindings.ts:45 (usePrefChoice)
- scenario: Bind a boolean with an encoding that stores "off" for false and "on" for true. The store preserves encoded values, so the checkbox receives a truthy "off" and the binding writes raw booleans instead of invoking the encoding. An encoded enum has the same problem with its displayed option and writes.
- evidence: read
- severity: medium
- fix: packages/prefs/src/prefBindings.ts
- size: function
- cause: bindings confuse stored and displayed values
- confidence: sure

## A stored scope becomes unreadable when its selector loses its last declaration
- where: packages/prefs/src/snapshot.ts:57 (readStored)
- scenario: Store dark/light gap values, then ship a schema that keeps the mode enum but removes the gap's scopes, with no other leaves split by mode. Reads immediately fall back to the default because prefSelectors omits mode, even though the schema still knows the enum and readStored promises that the old scope keeps reading until the first write.
- evidence: read
- severity: medium
- fix: packages/prefs/src/snapshot.ts, packages/prefs/src/splitCheck.ts, packages/prefs/src/store.ts
- size: design
- cause: declared split axes double as the readable selector index
- confidence: sure

## An auto leaf that starts unset cannot be pinned while clear
- where: packages/prefs/src/store.ts:184 (createPrefsStore.setAuto)
- scenario: A clearable enum starts auto and has neither an auto value nor a default. Turning Auto off calls set with undefined, which deletes the record. The leaf still reads as auto immediately and after reopening.
- evidence: read
- severity: medium
- fix: packages/prefs/src/store.ts, packages/prefs/src/storeWrites.ts, packages/prefs/src/stamp.ts, packages/prefs/src/migrate.ts
- size: design
- cause: pinned undefined and unset auto share the same storage state
- confidence: sure

## Pinning an auto paint at null substitutes its default paint
- where: packages/prefs/src/store.ts:184 (createPrefsStore.setAuto)
- scenario: An auto paint has a red default and an explicit null auto value. It reads null while auto. Turning Auto off pins red, though setAuto documents pinning what the leaf currently reads.
- evidence: read
- severity: medium
- fix: packages/prefs/src/store.ts
- size: line
- cause: nullish fallback treats a valid null as missing
- confidence: sure

## Integer-keyed children cannot be reordered
- where: packages/prefs/src/order.ts:55 (orderPrefGroup)
- scenario: A group's children are keyed "1" and "2" and its saved order is ["2", "1"]. Assigning the children to an ordinary object in that order still yields ["1", "2"] from Object.keys, so the returned group draws in the original order.
- evidence: read
- severity: low
- fix: packages/prefs/src/order.ts
- size: design
- cause: integer property enumeration overrides insertion order
- confidence: sure

## Rejected schemas leave open storage caches and can still migrate records
- where: packages/prefs/src/open.ts:35 (openPrefs), packages/prefs/src/open.ts:47 (openPrefsSync)
- scenario: Open a prefs schema with an accidental literal key "view.grid" and a new migration. The cache opens, attaches its storage and lifecycle listeners, and runs the migration before createPrefsStore rejects the dotted key. The caller gets no store to close, and the rejected open can already have persisted changes.
- evidence: read
- severity: medium
- fix: packages/prefs/src/open.ts
- size: function
- cause: schema validation follows resource acquisition and migration
- confidence: sure

## Reclosing a hook-owned store discards its session-only writes
- where: packages/prefs/src/usePrefsStore.ts:42 (lent)
- scenario: Call close() on a store returned by the hook, write a session-only value as PrefsStore permits, then unmount. The hook closes the store a second time and lent rebuilds its private cache from the original shared records, so a retained reference reads the old value again.
- evidence: read
- severity: low
- fix: packages/prefs/src/usePrefsStore.ts
- size: function
- cause: repeated close replaces the detached cache
- confidence: sure

## Dotted option values can make distinct animation axes share a name
- where: packages/prefs/src/weightAxes.ts:22 (createWeightAxes)
- scenario: Animate weights for selector "theme" with option "panel.dark" and selector "theme.panel" with option "dark". Both axes are named "theme.panel.dark", so the animator resolves that exact name to both indexes and an animation cannot address either by its own name.
- evidence: read
- severity: low
- fix: packages/prefs/src/weightAxes.ts
- size: design
- cause: ambiguous dot concatenation
- confidence: sure

## A failed stylesheet build leaves the schema edit untracked
- where: packages/prefs/src/vite.ts:70 (weaselPrefsCss.load)
- scenario: Start the dev server with a schema whose expected export is temporarily missing, then restore the export. The first virtual CSS load throws before registering any watch files. The plugin has no dependency from that failed load to invalidate or hot-update when the schema is fixed, so the developer has to request the stylesheet again.
- evidence: read
- severity: medium
- fix: packages/prefs/src/vite.ts
- size: function
- cause: stylesheet dependencies registered only after successful compilation
- confidence: likely

## Reset planning misses stored overrides in inactive selector options
- where: packages/prefs/src/sources/policy.ts:14 (sourceResetPlan), packages/prefs/src/sources/policy.ts:26 (sourceLeafIsAtReset)
- scenario: Use a store-backed PrefsForm with a gap default of 4, a dark-mode gap of 4, and a saved light-mode gap of 9. While dark is selected the source sees only 4, so the reset affordance says the leaf is already reset and the reset plan never calls the owner's onReset. Switching to light reveals the surviving override.
- evidence: read
- severity: medium
- fix: packages/prefs/src/sources/policy.ts, packages/prefs/src/sources/prefsSource.ts, packages/prefs/src/sources/valuesSource.ts, packages/ui/src/components/Prefs/PrefsForm.tsx
- size: design
- cause: reset compares only the currently resolved value
- confidence: sure

## Equal weights for integer-like options ignore schema order
- where: packages/prefs/src/snapshot.ts:174 (weightsUnder)
- scenario: An enum selector declares "2" before "1". A dependent string differs between those options. Passing equal weights for both chooses the value for "1", since the object built in schema order enumerates integer-like keys in numeric order. The documented tie break is the first option, "2".
- evidence: read
- severity: low
- fix: packages/prefs/src/snapshot.ts, packages/prefs-schema/src/scope.ts
- size: design
- cause: integer property enumeration overrides selector order
- confidence: sure

## Proposed scope values bypass the leaf's repair rules
- where: packages/prefs/src/snapshot.ts:68 (resolveHeld)
- scenario: A number pref has max 10 and a closed selector proposes 20 for one option. With that option selected, the store reads 20 until the option is written. Storing the exact same 20 changes the read to 10 because repair only visits stored members.
- evidence: read
- severity: medium
- fix: packages/prefs/src/snapshot.ts, packages/prefs-schema/src/scope.ts
- size: function
- cause: proposed values enter during weighing after stored values are repaired
- confidence: sure

## A same-path alias shadows its target for reset and auto
- where: packages/prefs/src/sources/policy.ts:17 (sourceResetPlan), packages/prefs/src/sources/valuesSource.ts:42 (createValuesSource)
- scenario: A form layout puts an alias to "grid" under its own key "grid", with the real auto-capable boolean in over. The row renders the target and reads/writes its value at "grid", but reset picks the alias node and produces no writes, and autoAt checks the alias and reports that auto is unavailable.
- evidence: read
- severity: medium
- fix: packages/prefs/src/sources/policy.ts, packages/prefs/src/sources/valuesSource.ts
- size: function
- cause: non-value alias wins source schema lookup
- confidence: sure

## An unset auto boolean makes its bound checkbox uncontrolled
- where: packages/prefs/src/prefBindings.ts:33 (usePrefToggle)
- scenario: A boolean with default true starts auto without an auto value. The binding returns undefined as isSelected, and a Checkbox using the documented spread renders its own default false. If the leaf is unpinned again from a selected state later, the control again falls back to its own state instead of showing the leaf's default.
- evidence: read
- severity: medium
- fix: packages/prefs/src/prefBindings.ts
- size: line
- cause: boolean assertion leaves undefined unchanged at runtime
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
<!-- done: 17 findings, files read: 22 -->
