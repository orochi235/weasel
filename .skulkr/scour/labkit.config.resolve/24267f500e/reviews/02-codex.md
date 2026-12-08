## Copying a sparse default array turns its holes into entries
- where: packages/labkit/src/config/path.ts:51 (copyTree)
- scenario: Use a sparse array such as [1, , 3] as an f.custom default. Each call to the schema's defaults produces an array with an own undefined element at index 1, so methods such as map now visit an index they skipped on the original.
- evidence: read
- severity: low
- fix:
- size: function
- cause: array iteration materializes holes
- confidence: sure

## Filling defaults overflows on a circular record
- where: packages/labkit/src/config/path.ts:87 (fillConfigDefaults)
- scenario: Supply a circular plain object as an f.custom default, then seed the trial with a value for a different field. The schema's copy preserves the cycle, but filling the missing config field follows it recursively until a RangeError aborts trial creation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: merge recursion has no visited-node tracking
- confidence: sure

## Config schema lookup cannot reach object fields under a section
- where: packages/labkit/src/config/path.ts:99 (schemaNodeAt)
- scenario: Import a PrefObject whose children include a section named "Dimensions" containing width. Looking up "box.width" returns undefined, even though that is the object's field value path. The section key adds no segment, and passing it explicitly also fails.
- evidence: read
- severity: low
- fix:
- size: function
- cause: direct child lookup skips members of presentational sections
- confidence: sure

## Inferred labels miss camel-case boundaries next to accented letters
- where: packages/labkit/src/config/rules.ts:8 (titleCase)
- scenario: A field named "duréeÉcoulée" without a label is shown as "Duréeécoulée", where the two words should be separated just as they are for "elapsedTime".
- evidence: read
- severity: low
- fix:
- size: line
- cause: word-boundary regex uses ASCII-only letter ranges
- confidence: sure

## The rail evaluates enable predicates inside groups that are hidden
- where: packages/labkit/src/config/railConditions.ts:47 (withFunctions)
- scenario: A group is shown only while config has loaded a selected record. One child's enable predicate reads a field of that record. On a render with no selection, the panel can skip the hidden subtree, but sectionTree runs the child predicate before visibility is applied and can throw while building the rail.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: eager enable-predicate folding before visibility pruning
- confidence: sure

## An alias over another schema loses its target's disabled state in the rail verdict
- where: packages/labkit/src/config/railConditions.ts:141 (configVerdict)
- scenario: Resolve a config containing f.alias('view.grid') over a prefs schema where view.grid has a failing enableIf. The panel's status lookup follows the target in the external schema and reports disabled. The rail verdict searches only the local group and never adds the alias to disabledPaths.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: alias schema and target judge omitted from the condition walk
- confidence: sure

## Section wrapping leaves aliases pointing at their former paths
- where: packages/labkit/src/config/sectionTree.ts:183 (sectionTree)
- scenario: Put a leaf named grid in the View section and f.alias('grid') in Shortcuts. The rail moves the target to view.grid but keeps the alias's of as grid. PrefsForm over the produced group cannot find that target and shows an unresolved alias instead of the grid control.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: alias references survive renesting without path translation
- confidence: sure

## Hiding an earlier section reassigns the selected section's slug
- where: packages/labkit/src/config/sectionTree.ts:190 (sectionTree)
- scenario: Open the second of two top-level sections named "Hold on" and "Hold-on", which share a slug base. Toggle a condition that hides the first. The still-visible second section takes the first section's slug, so the form's selected path no longer opens that section and may fall back to an unrelated page.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: synthetic paths allocated only after visibility filtering
- confidence: sure

## A config action in the rail receives no config or writer
- where: packages/labkit/src/config/railConditions.ts:153 (configVerdict)
- scenario: Put f.action(({ setConfig }) => setConfig('grid', false)) in a section. The panel binds the config and writer before the action runs. The rail passes the same callback directly to PrefsForm, which invokes it with just the path, so pressing the button throws.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/sectionTree.ts
- size: design
- cause: config action callback passed through as a prefs action callback
- confidence: sure

## Dynamic numeric bounds read the wrong value tree in the rail
- where: packages/labkit/src/config/railConditions.ts:153 (configVerdict)
- scenario: Import a section containing floor and width, with width specifying minAt as read => read('floor'). With floor stored at 30, the panel uses 30 as the minimum. The rail retains the callback but moves floor under the section slug, so the form's read('floor') returns undefined and width loses the minimum.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bound callbacks left to read renested form values
- confidence: sure

## Section wrapping breaks split-value selector lookup
- where: packages/labkit/src/config/sectionTree.ts:183 (sectionTree)
- scenario: Put enum mode and width.per('mode') in View and pass the split width scope to PrefsForm under view.width. The form still looks for an enum at mode, though it now lives at view.mode, and omits the per-mode controls.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: scope selector addresses retained in the original namespace
- confidence: sure

## Deleted default map entries return when a trial reloads
- where: packages/labkit/src/config/path.ts:87 (fillConfigDefaults)
- scenario: Declare bands with f.map({ bass: 1 }, f.number(0)), delete bass, save the trial, and reopen it. Hydration merges the stored empty bands map with the default record before repairing it against the schema, which restores bass. Only a missing bands value should cause the whole map's default to be used.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/hydrate.ts, packages/labkit/src/trial/trialOps.ts
- size: design
- cause: fallback merge treats map entries as missing schema fields
- confidence: sure

## Files read

packages/labkit/src/config/params.fixtures.ts
packages/labkit/src/config/params.ts
packages/labkit/src/config/path.ts
packages/labkit/src/config/railConditions.ts
packages/labkit/src/config/resolve.ts
packages/labkit/src/config/rules.ts
packages/labkit/src/config/sectionTree.ts

<!-- done: 12 findings, files read: 7 -->
