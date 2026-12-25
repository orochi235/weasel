## A custom-rendered heading candidate blocks a later eligible candidate
- where: packages/labkit/src/config/headingLeaf.ts:30 (headingLeaf)
- scenario: Mark two booleans as headings and give the first a custom renderer. The first passes prefFitsHeading but fails fits, so neither checkbox goes into the heading even though the second has a built-in compact control. The warning for the second incorrectly says the first took the heading.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/headingLeaf.ts
- size: function
- cause: selection and final eligibility use different predicates
- confidence: sure

## Merging a prefs section can blend two map values
- where: packages/labkit/src/config/over.ts:63 (withOverValues)
- scenario: Give an over PrefSection a colors map, with trial colors { a: 'red' } and lab colors { b: 'blue' }. The section is discarded for lookup and beside merges the records so the trial reads the extra b entry. The same declared map in a PrefGroup keeps the trial's map whole.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/over.ts
- size: function
- cause: schema lookup only initialized for groups
- confidence: sure

## Copy settings drops over values declared with dotted section keys
- where: packages/labkit/src/config/over.ts:91 (overValuesIn)
- scenario: An instrument is drawn over a PrefSection with the member 'view.grid', and the lab has stored { view: { grid: false } }. Copy settings as JSON drops view.grid because heldBy looks up the segment 'view' among members keyed by whole paths. The exported settings should include the stored false.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/over.ts
- size: function
- cause: whole-path section members treated as segment-keyed children
- confidence: sure

## Importing prefs disables an outer section's switch when it sits in a nested section
- where: packages/labkit/src/config/fromPrefsConditions.ts:153 (sectionLeaves)
- scenario: Give a section enableIf { path: 'on' } and put its false on checkbox in a nested section with no conditions. Prefs keeps the checkbox enabled so it can turn the outer section on. After configFromPrefs the outer condition is in above, and seated applies it to the checkbox without testing whether it reads that path.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/fromPrefsConditions.ts, packages/labkit/src/config/fromPrefs.ts
- size: design
- cause: flattening preserves switch exceptions only for the immediate owner
- confidence: sure

## Prefs round-tripping adds valueless rows to config defaults
- where: packages/labkit/src/config/fromPrefs.ts:226 (configFromPrefs)
- scenario: Round-trip f.schema({ run: f.action(() => {}), on: f.boolean(false) }) through prefsFromConfig and configFromPrefs. The original defaults have only on, whereas the imported defaults also have an own run key with value undefined. Code checking for configured paths or enumerating the defaults now sees the button as a setting.
- evidence: read
- severity: low
- fix: packages/labkit/src/config/fromPrefs.ts
- size: line
- cause: default collection filters encoding but ignores valueless leaves
- confidence: sure

## Auto writes recognize object fields locally but miss them in the over schema
- where: packages/labkit/src/config/leaves.ts:47 (configLeafAt)
- scenario: An instrument drawn over a prefs group containing an auto-capable object field style.width applies AUTO at style.width. applyConfigWrite drops the sentinel from its auto paths because prefLeafAt stops at the style object. The same object field in the local schema is found by schemaNodeAt and joins the auto paths.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/leaves.ts
- size: function
- cause: local and over lookups descend to different depths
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
