## Action namespaces with the same normalized key get merged into one group
- where: packages/prefs/src/edit/actionCatalog.ts:34 (fileUnder)
- scenario: Register `image-tools.crop` and `imageTools.resize`. Both namespace keys normalize to `imageTools`, so Resize goes into the Image-tools group. The Actions pane should file each namespace in its own group and assign a unique tree key to the second group.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/actionCatalog.ts
- size: function
- cause: normalized key used as namespace identity
- confidence: sure

## Fold settings can collide across drafts and asset IDs
- where: packages/prefs/src/edit/assetScope.ts:20 (scopedKey)
- scenario: Draft `editor` with asset `tools:folds:main` and draft `editor:folds:tools` with asset `main` both write to `editor:folds:tools:folds:main`. Opening either editor can load the other one's folded rows. Asset IDs already support colons, and the draft key and asset ID need independent boundaries.
- evidence: read
- severity: low
- fix: packages/prefs/src/edit/assetScope.ts, packages/prefs/src/edit/folds.ts
- size: function
- cause: ambiguous storage key delimiter
- confidence: sure

## A layout can resolve its aliases against another layout or the action catalog
- where: packages/prefs/src/edit/assetSet.ts:102 (overOf)
- scenario: Configure a layout over an ID formerly occupied by a schema and now occupied by an Actions asset. An alias whose path matches an action pref can resolve against the catalog, even though the layout has no target dialog and should resolve against the empty fallback.
- evidence: read
- severity: low
- fix: packages/prefs/src/edit/assetSet.ts
- size: line
- cause: target asset kind unchecked
- confidence: sure

## Reopening after a source update can erase one asset's redo history
- where: packages/prefs/src/edit/assetSetCodec.ts:103 (assetSetCodec.openDraft)
- scenario: Edit dialog A and undo back to its baseline, leaving a redo step. Close the editor and change A's shipped source before reopening. The saved current root carries to the new baseline, so the per-asset draft reader returns null before recovering its steps. The codec then drops the outer draft if there are no other edits. The redo should remain available against the new source.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/assetSetCodec.ts, packages/prefs/src/edit/draft.ts
- size: function
- cause: carried current root used to decide whether saved steps matter
- confidence: sure

## An empty attribute selection throws in the exported aggregator
- where: packages/prefs/src/edit/attrAggregate.ts:106 (aggregateAttributes)
- scenario: A caller with no currently selected nodes passes `[]` to compute the common form. Destructuring leaves `first` undefined and `common('shared')` throws at `first[part]`. The function accepts a plain readonly array, so an empty selection should produce an empty aggregate.
- evidence: read
- severity: low
- fix: packages/prefs/src/edit/attrAggregate.ts
- size: function
- cause: unchecked first element
- confidence: sure

## Bundle cycles through atoms leave the atom link unmarked
- where: packages/prefs/src/edit/bundleChecks.ts:87 (bundleProblems)
- scenario: Atom `snap` includes bundle `edit`. Add `snap` as a part of `edit`. The graph detects the resulting cycle and marks the `edit` group, but the `snap` row that closes the loop has no cycle mark. Both the bundle and the link should be marked.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/bundleChecks.ts
- size: line
- cause: cycle marker checks bundle links only
- confidence: sure

## Reordering includes can change preset registration order but exports an empty patch
- where: packages/prefs/src/edit/bundleExport.ts:74 (bundleChanges)
- scenario: Drag include `snap` ahead of include `select` within their parent bundle, where both register competing actions. The membership comparison sees the same IDs in the same parent, so the export contains neither changes nor a bundle snapshot. Include order determines preset registration order, so the exported document needs to carry the new sequence.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/bundleExport.ts
- size: design
- cause: export reduces ordered member rows to membership sets
- confidence: sure

## Deleting a bundle and reusing its ID can omit the original package from export
- where: packages/prefs/src/edit/bundleExport.ts:104 (touched)
- scenario: Remove `select` from package A, which also contains `move`, then create a distinct `select` with a different label in package B. The export records both removal and creation, but both touch lookups resolve `select` to B. The edited snapshot should include A's remaining `move` too. The emitted create-before-remove commands also use the same ID without disambiguating the two bundles.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/bundleExport.ts
- size: function
- cause: old and new bundle identities share one ID lookup
- confidence: sure

## A bundle's deliberate rename to a numeric suffix is discarded
- where: packages/prefs/src/edit/bundleTree.ts:42 (bundleIdOf)
- scenario: Rename the key of bundle `select` to `select2` in its original package, where the new key is free. The editor changes the key and follows links to it, but the reader still returns `select`, so export reports no rename. Preserve collision-generated suffixes while recognizing a key explicitly set by the author.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/bundleTree.ts, packages/prefs/src/edit/assetSetEdit.ts
- size: design
- cause: intentional renames indistinguishable from generated suffixes
- confidence: sure

## New bundles in different packages can acquire the same preset ID
- where: packages/prefs/src/edit/bundleTree.ts:156 (readBundles)
- scenario: Drop the Bundle palette item into two packages. Each can take the default sibling-local key `bundle`; each is then exported as a preset with ID `bundle`. The preview's holder map overwrites one definition and the runtime rejects two different presets sharing an ID. The editor should assign distinct IDs or surface the collision before exporting.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/bundleTree.ts, packages/prefs/src/edit/bundleChecks.ts, packages/prefs-editor/src/PrefSchemaEditor/useBundleView.tsx
- size: design
- cause: sibling-local tree keys reused as global preset IDs
- confidence: sure

## Removing a direct atom row can hide an atom still loaded indirectly
- where: packages/prefs/src/edit/bundleTree.ts:127 (bundleTree)
- scenario: Bundle `edit` includes atom `snap` and bundle `extras`, while `snap` includes a second atom `guides` also directly included by `extras`. Remove the `guides` row from `extras`. Its only tree row is gone, so the preview drops its actions and tools even though `snap` still includes it and the runtime still loads it.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/bundleTree.ts, packages/prefs/src/edit/bundleChecks.ts, packages/prefs-editor/src/PrefSchemaEditor/BundlePreview.tsx
- size: design
- cause: atom definitions sourced from editable membership rows
- confidence: sure

## A dangling bundle link can silently bind to a bundle in a different package
- where: packages/prefs/src/edit/bundleTree.ts:145 (memberOf)
- scenario: Set a bundle link's target to `oldPackage.select` when that path is absent but another package contains a bundle with ID `select`. The fallback reports the last segment as a valid member ID, so the preview and export include the unrelated bundle. The missing target should stay unresolved.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/bundleTree.ts
- size: function
- cause: unresolved path suffix treated as global ID
- confidence: sure

## Negated conditions lose an unconditional branch in the flow
- where: packages/prefs/src/edit/conditionFlow.ts:95 (prefConditionFlow)
- scenario: Draw `{ not: { any: [{ all: [] }, { path: 'grid', is: true }] } }`. The inner empty `all` always holds, so the full condition never holds. Drawing the inner graph with no entry IDs erases the empty branch, leaving a single grid test in the negation cluster and a route to the end. The diagram should show that the condition cannot hold.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/conditionFlow.ts
- size: function
- cause: empty entry list erases pass-through branches
- confidence: sure

## Attribute aggregation misses values in dotted object fields
- where: packages/prefs/src/edit/attrAggregate.ts:24 (splitObject)
- scenario: A custom object attribute declares `'nib.angle'` and `width`. Two selected nodes store the same nested `nib.angle` of 30 and differing widths. The aggregator reads the literal property `'nib.angle'` and omits it from the agreed values, so the field can display its fallback instead of 30. If the angles differ, the same lookup fails to mark them mixed.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/attrAggregate.ts
- size: function
- cause: dotted object field read as a literal property
- confidence: sure

## Editing a field of a scalar-backed object discards its other values
- where: packages/prefs/src/edit/attrAggregate.ts:62 (setObjectField)
- scenario: A custom stroke attribute defines `fromScalar` to lift a held color string into an object with paint. Set the Width field on selected nodes holding scalar colors. The underlying field write starts from an empty object and replaces each scalar with just the new width, losing its paint. A field edit should start with each attribute's lifted object.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/attrAggregate.ts, packages/prefs-editor/src/PrefSchemaEditor/AttributesPane.tsx
- size: function
- cause: object field edits bypass scalar lifting
- confidence: sure

## Renaming a bundle breaks the preview of atoms that include it
- where: packages/prefs/src/edit/bundleChecks.ts:26 (holdersOf)
- scenario: Atom `snap` includes the bundle `guides`, and bundle `edit` includes `snap`. Rename `guides` to `viewGuides`. Tree alias links follow the rename, but the atom still supplies the original string ID, so the Edit preview drops all of Guides' actions and tools. The dependency of the unchanged atom should follow the renamed bundle.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/bundleChecks.ts, packages/prefs/src/edit/bundleTree.ts, packages/prefs/src/edit/assetSetEdit.ts
- size: design
- cause: atom includes bypass bundle identity tracking
- confidence: sure

## Carry moves a newly inserted row when upstream adds the same key elsewhere
- where: packages/prefs/src/edit/carry.ts:19 (carriedKeys)
- scenario: The original order is `[general, advanced]`. In a draft, insert `shortcuts` between them. A new source adds its own `shortcuts` after `advanced`. The merge keeps the draft's row contents but adopts the source's placement, even though the draft inserted the row after `general`. Keep the placement of a draft-added row when carrying that row.
- evidence: read
- severity: low
- fix: packages/prefs/src/edit/carry.ts
- size: function
- cause: colocated additions bypass draft insertion order
- confidence: sure

## Files read

packages/prefs/src/edit/actionCatalog.ts
packages/prefs/src/edit/actionLeaves.ts
packages/prefs/src/edit/aliases.ts
packages/prefs/src/edit/assetExport.ts
packages/prefs/src/edit/assetScope.ts
packages/prefs/src/edit/assetSet.ts
packages/prefs/src/edit/assetSetChanges.ts
packages/prefs/src/edit/assetSetCodec.ts
packages/prefs/src/edit/assetSetEdit.ts
packages/prefs/src/edit/attrAggregate.ts
packages/prefs/src/edit/autoRows.ts
packages/prefs/src/edit/bundleChecks.ts
packages/prefs/src/edit/bundleExport.ts
packages/prefs/src/edit/bundleTree.ts
packages/prefs/src/edit/carry.ts
packages/prefs/src/edit/conditionFlow.ts

<!-- done: 17 findings, files read: 16 -->
