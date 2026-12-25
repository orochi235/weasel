## A custom-rendered heading candidate blocks the next eligible control
- where: packages/labkit/src/config/headingLeaf.ts:30 (headingLeaf)
- scenario: Mark two switches with .heading() in one section and give the first a custom renderer. The first fails the final fit check, but the second is skipped and warned that the first takes the heading. The second built-in switch should take the heading.
- evidence: read
- severity: low
- fix: packages/labkit/src/config/headingLeaf.ts
- size: function
- cause: selection uses a weaker fit check than placement
- confidence: sure

## Copy Settings drops values declared at dotted paths in an over section
- where: packages/labkit/src/config/over.ts:91 (overValuesIn)
- scenario: Draw a config over a PrefSection declaring a setting at `view.grid`, then edit that setting through an alias. The lab writer stores `{ view: { grid: true } }`. Copy Settings asks the section for a child keyed `view`, finds only `view.grid`, and drops the edited setting from the JSON.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/over.ts
- size: function
- cause: nested values filtered against flat section keys
- confidence: sure

## Settings export merges map entries that the trial's own map replaces
- where: packages/labkit/src/config/over.ts:63 (withOverValues)
- scenario: A trial owns a `colors` map containing only `a`, and its over PrefSection declares a `colors` map whose lab value contains `b`. Copy Settings emits both entries. The trial's own map should be exported whole, as it is when the over schema is a PrefGroup.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/over.ts
- size: function
- cause: section schemas bypass schema-aware merging
- confidence: sure

## Prefs imports put display-only rows in the trial's default config
- where: packages/labkit/src/config/fromPrefs.ts:176 (shapeOf)
- scenario: Import a prefs section with an alias, label or separator through f.prefs. Its default is inserted at the row's key even though the row holds no setting. Copy Settings serializes that undefined entry as null, whereas the corresponding builder row leaves the key absent.
- evidence: read
- severity: low
- fix: packages/labkit/src/config/fromPrefs.ts
- size: line
- cause: all imported leaves enter the defaults list
- confidence: sure

## Copy Settings strips extra fields from an over object's stored value
- where: packages/labkit/src/config/over.ts:106 (heldBy)
- scenario: An app supplies an over object preference with declared field `width` and a stored value `{ width: 4, preset: 'compact' }`. Prefs object repair keeps extra fields, and the lab's over reader can return the whole record. Copy Settings recurses into the object's children and drops `preset`, even though the object is a single setting that should be copied whole.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/over.ts
- size: line
- cause: object leaves treated as schema groups
- confidence: sure

## Auto writes register display-only rows as settings
- where: packages/labkit/src/config/leaves.ts:46 (configLeafAt)
- scenario: A config has a label keyed `note`. A config writer given `note` and the AUTO sentinel uses configLeafAt to decide whether to unpin a setting. It records `note` in autoPaths even though there is no value to resolve there. The same happens for a button or separator.
- evidence: read
- severity: low
- fix: packages/labkit/src/config/leaves.ts
- size: function
- cause: checks for a leaf rather than a value-holding leaf
- confidence: sure

## Files read

packages/labkit/src/config/compound.ts
packages/labkit/src/config/curveNode.ts
packages/labkit/src/config/declarationEmit.fixture.ts
packages/labkit/src/config/drawsOwn.ts
packages/labkit/src/config/enableFunctions.ts
packages/labkit/src/config/fieldSweep.ts
packages/labkit/src/config/fromPrefs.ts
packages/labkit/src/config/fromPrefsConditions.ts
packages/labkit/src/config/headingLeaf.ts
packages/labkit/src/config/index.ts
packages/labkit/src/config/leaves.ts
packages/labkit/src/config/numberNode.ts
packages/labkit/src/config/over.ts

<!-- done: 6 findings, files read: 13 -->
