## A custom-rendered heading candidate blocks a later eligible control
- where: packages/labkit/src/config/headingLeaf.ts:30 (headingLeaf)
- scenario: Mark two booleans as heading controls and give the first a custom renderer. The first fails the final eligibility check, but still blocks the second and causes a warning saying the first takes the heading. The second should take the heading.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: candidate selection omits the custom-renderer check
- confidence: sure

## Section-form over schemas merge map values that should stay whole
- where: packages/labkit/src/config/over.ts:63 (withOverValues)
- scenario: A trial has `colors: { a: 'red' }` and the lab has `colors: { b: 'blue' }`. Declare the map in a PrefSection passed as over. The combined record contains both colors, although the trial's map should win whole, as it does when the same map is declared in a PrefGroup.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: merge discards the schema when its root is a section
- confidence: sure

## Schema-scoped snapshots omit values declared with dotted keys
- where: packages/labkit/src/config/over.ts:102 (heldBy)
- scenario: A PrefSection declares a leaf at `view.grid` and the lab stores `{ view: { grid: true } }` through its normal setter. The snapshot projection looks for a child keyed `view`, drops that branch, and omits the stored setting.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: projection matches storage segments against unsplit schema keys
- confidence: sure

## Schema-scoped snapshots strip extra fields from object leaf values
- where: packages/labkit/src/config/over.ts:107 (heldBy)
- scenario: An over schema describes an object leaf `style` with a `color` control, and its app stores `{ color: 'red', opacity: 0.5 }` for that leaf. The snapshot drops opacity even though the projection promises to keep leaf values whole.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: presence of children conflates object leaves with structural groups
- confidence: sure

## Importing a prefs section disables its switch when the switch sits in a nested section
- where: packages/labkit/src/config/fromPrefsConditions.ts:151 (sectionLeaves)
- scenario: A Look section has `enableIf: { path: 'lit' }`, and its nested More section contains `lit` and `gain`. With lit off, prefs keeps lit editable and disables gain, as covered by status.switch.test.ts. The import folds Look's test into the inherited conditions, so it disables lit too and the control cannot turn the section back on.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/fromPrefs.ts
- size: function
- cause: section flattening loses switch exemptions for ancestor section conditions
- confidence: sure

## Imported defaults include rows that hold no setting
- where: packages/labkit/src/config/fromPrefs.ts:176 (shapeOf)
- scenario: Import a prefs schema with an alias to a setting or round-trip a lab schema with an action through prefs. The imported defaults record gains an own key for the alias or action with value undefined. These rows hold no value, and the normal schema builder omits them from defaults.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: leaf collection for defaults omits the value-bearing check
- confidence: sure

## Config leaf lookup misses object fields declared in the over schema
- where: packages/labkit/src/config/leaves.ts:47 (configLeafAt)
- scenario: For a numeric field `style.width` inside an object in the over schema, lookup returns undefined because prefLeafAt stops at the object. The same field declared locally is found. The panel's draft cleanup uses this lookup and treats the over field as missing when reconciling pending edits.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: fallback uses a lookup restricted to whole prefs leaves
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
<!-- done: 7 findings, files read: 13 -->
