## An empty weights object changes a legacy cyclic selector's answer
- where: packages/prefs/src/store.ts:309 (readValue)
- scenario: Use the two mutually scoped selectors from store.scopeRead.test.ts, with a selected as light by the cycle fallback and a's branch for b's current option holding dark. get('a') returns light and downstream prefs select its light branch. get('a', { weights: {} }) returns dark even though no weights override any selector.
- evidence: read
- severity: low
- size: function
- cause: weighted reads refold a selector that the selection resolver already settled
- confidence: sure

## A scope write can persist a selector that the store refuses to read
- where: packages/prefs/src/storeWrites.ts:138 (prefWrites)
- scenario: A number pref declares a scope by a clearable enum, such as a layout choice that can be deselected. The scope checker warns, but the store still opens. Setting the number from 4 to 8 writes a scope by the refused selector, and the next get returns 4 because the read rejects that scope. The otherwise valid number edit should remain visible.
- evidence: read
- severity: low
- size: function
- cause: writes use raw declared axes while reads use admitted and validated axes
- confidence: sure

## A proposed nested scope reads the leaf default until someone edits it
- where: packages/prefs/src/repairedOverrides.ts:15 (repaired)
- scenario: Read the nested size schema from store.scopeSpec.test.ts before calling set. Dark proposes a scope with compact 2 and roomy 8. Both densities read 1 because number repair receives the entire nested scope as a candidate number. The write path still recognizes the nested declaration and preserves roomy 8 after the first edit.
- evidence: read
- severity: medium
- fix: packages/prefs/src/snapshot.ts
- size: function
- cause: proposed scopes are repaired as scalar leaf values
- confidence: sure

## A scene length is shifted by the unit scope's origin
- where: packages/prefs/src/scopedUnit.ts:43 (prefLeafInUnitScopes)
- scenario: Show a width of 20 world units inside the affine scope used in quantity's scope tests, with factor 2 and origin offset 100. The field displays -40 and typing a width of 10 writes 120 world units. A width uses the scale alone and should display 10 and write 20.
- evidence: read
- severity: medium
- size: function
- cause: length leaves use the same affine conversion as positions
- confidence: sure

## Deselecting a scoped choice can immediately select its shared choice
- where: packages/prefs/src/prefBindings.ts:90 (usePrefChoice)
- scenario: Bind a clearable scoped enum to a segmented control after loading a scope whose dark override is compact and whose shared member is roomy. Deselect compact in dark mode. The hook passes undefined to set, which clears the override and exposes roomy. The binding advertises that deselecting a clearable leaf clears the selection.
- evidence: read
- severity: medium
- fix: packages/prefs/src/storeWrites.ts
- size: design
- cause: a cleared scoped member and an inherited member share the same write
- confidence: sure

## CSS defaults can use the server variant of an app dependency
- where: packages/prefs/src/vite.ts:104 (buildSheet)
- scenario: A schema imports a default from a package with browser and Node conditional exports, analogous to the conditional package fixture in vite.test.ts. The app resolves the browser value, while the schema runner strips the default client conditions and adds Node's conditions. The generated CSS can therefore disagree with the schema bundled into the client.
- evidence: read
- severity: medium
- size: design
- cause: the runner's server resolution replaces client conditions
- confidence: sure

## A group reset can take an overlay alias's default from the layout
- where: packages/prefs/src/sources/policy.ts:27 (sourceResetPlan)
- scenario: A form has a layout alias named quickSize pointing to size in its overlay, whose default is 12. The layout also declares a local size leaf with default 8. Reset the group containing quickSize while the held size is 20. The alias is drawn with the overlay leaf, but the reset resolves its target through the local leaf and writes 8. The alias should reset to 12.
- evidence: read
- severity: medium
- size: function
- cause: alias resets use local-first lookup even when the form resolves aliases in the overlay
- confidence: sure

## A solid stroke keeps offering a reset that removes an already absent dash
- where: packages/prefs/src/sources/selectionSource.ts:52 (createSelectionSource)
- scenario: Select a solid stroke with no dash array using the default node properties. The panel's selection source reads the absent dash as undefined, which the encoding shows as solid. Reset comparisons compare undefined to the option string 'solid' and report a change is needed. Resetting writes undefined, so the same reset is still offered.
- evidence: read
- severity: medium
- size: function
- cause: the reset check compares the raw held value against a decoded enum default
- confidence: sure

## Editing one proposed member can lose an endless sibling on a JSON round trip
- where: packages/prefs/src/storeWrites.ts:140 (prefWrites)
- scenario: In the nested proposal pattern from store.scopeSpec.test.ts, declare the number's upper end endless and let the roomy proposal hold Infinity. With a JSON storage adapter, edit only compact. The write encodes the new compact value and copies the original raw Infinity from the proposed scope into the stored override. JSON converts it to null, so roomy reads the number's default after reopening.
- evidence: read
- severity: medium
- size: function
- cause: infinity encoding runs before writeDeclared copies members from the declaration
- confidence: sure

## Fixing an import that broke the first CSS load can leave the dev page in error
- where: packages/prefs/src/vite.ts:67 (load)
- scenario: Import the virtual CSS from the app and give a helper used exclusively by the schema a syntax error on the first load. The catch adds the helper as a watch file, then throws before Vite can link the helper to the stylesheet in CSS analysis. Saving the corrected helper clears the plugin's sheet cache, but Vite has no affected client module to reload. The virtual sheet recovers on a fresh request, while the open page can still show the error.
- evidence: read
- severity: low
- size: function
- cause: the failure path registers filesystem watching without establishing a dev module dependency or triggering recovery
- confidence: likely

## Files read

packages/prefs/src/open.ts
packages/prefs/src/order.ts
packages/prefs/src/pair.ts
packages/prefs/src/prefBindings.ts
packages/prefs/src/react.ts
packages/prefs/src/repairedOverrides.ts
packages/prefs/src/scopedUnit.ts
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

<!-- done: 10 findings, files read: 24 -->
