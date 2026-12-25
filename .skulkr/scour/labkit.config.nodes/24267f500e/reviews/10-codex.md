## A dotted union tag is written to the wrong property in the default
- where: packages/labkit/src/config/compound.ts:220 (compound.union)
- scenario: Build `f.union('paint.type', { solid: f.object({ opacity: f.number(1) }) })`. The default contains a literal `'paint.type': 'solid'` property. Prefs looks at `paint.type` as a nested path, so it cannot identify the default variant, and switching variants writes a different object shape.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: literal tag assignment and value type disagree with prefs path semantics
- confidence: sure

## A custom-rendered heading mark blocks a later eligible heading control
- where: packages/labkit/src/config/headingLeaf.ts:30 (headingLeaf)
- scenario: Mark two booleans in one section with `.heading()`, and give the first a custom renderer with `.render(...)`. The first passes the prefs fit check but cannot be lifted by labkit. The second fits both checks, yet the section gets no heading control and the warning says the first takes it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first candidate selected with only part of the eligibility check
- confidence: sure

## Importing a prefs section can disable its only switch
- where: packages/labkit/src/config/fromPrefsConditions.ts:151 (sectionLeaves)
- scenario: A prefs section has `enableIf: { path: 'on', is: true }` and a nested presentation section contains the `on` boolean with default false. Prefs keeps the nested switch enabled via `prefSectionOwner`. Once imported with `configFromPrefs`, the outer condition is treated as an inherited condition and is added to the switch itself, so the user cannot turn it on.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: switch exemptions only apply to the innermost section condition
- confidence: sure

## A PrefSection overlay merges a map that should stay whole
- where: packages/labkit/src/config/over.ts:63 (withOverValues)
- scenario: Pass a PrefSection with a map leaf `colors`, trial values `{ colors: { a: 'red' } }`, and lab values `{ colors: { b: 'blue' } }`. The merged panel config includes both entries. The equivalent PrefGroup keeps only the trial's map, as the helper promises.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: schema-aware merging only uses PrefGroup
- confidence: sure

## Projecting overlay values drops fields inside an object leaf
- where: packages/labkit/src/config/over.ts:106 (heldBy)
- scenario: Export a trial overlay with an object leaf whose schema currently declares only `width`, and whose saved value is `{ width: 10, height: 20 }` from an earlier schema. The export removes `height`, even though prefs retains extra fields and the helper promises to keep each leaf whole.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: object leaves traversed as schema groups
- confidence: sure

## Copy Settings omits overlay values declared with dotted PrefSection keys
- where: packages/labkit/src/config/over.ts:91 (overValuesIn)
- scenario: Draw a trial over a PrefSection with a numeric member keyed `'view.zoom'`. The default lab writer stores an edit as `{ view: { zoom: 2 } }`, which the panel and instrument can read. Copy Settings drops it because the projection checks for a schema child keyed `view`, while the section declares the whole path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: section member paths treated as group child keys
- confidence: sure

## Hydrating a split setting replaces all of its choices with the scalar default
- where: packages/labkit/src/config/leaves.ts:34 (repairedConfig)
- scenario: Use the documented rail write adapter, `tree.configValueFor(value)`, to store separate widths by mode for `f.number(1).per('mode')`. A saved width such as `{ $by: 'mode', $in: { a: 2, b: 4 } }` reaches hydration. The repair treats the whole object as an invalid number and replaces it with 1. The prefs storage path instead repairs each choice within the scope.
- evidence: read
- severity: high
- fix:
- size: function
- cause: scalar repair applied to the stored scope wrapper
- confidence: sure

## Imported presentation rows become keys in config defaults
- where: packages/labkit/src/config/fromPrefs.ts:176 (shapeOf)
- scenario: Round-trip `f.schema({ title: f.label('Layout'), amount: f.number(2) })` through `prefsFromConfig` and `configFromPrefs`. The original defaults contain only `amount`; the round-tripped defaults add an own `title: undefined` key. The same happens with actions and aliases, which prefs declares valueless.
- evidence: read
- severity: low
- fix:
- size: line
- cause: defaults collection includes valueless leaves
- confidence: sure

## A field sweep omits the infinity choice of an endless slider
- where: packages/labkit/src/config/fieldSweep.ts:47 (fieldSweep)
- scenario: Sweep `f.number(10).range(0, 100).step(10).endless('never')`. The slider can pick the labeled infinity stop, but the sweep ends at 100. The lower infinity stop is likewise absent with `'min'` or `'both'`.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sweep generation ignores endless endpoints
- confidence: sure

## A hidden alias still runs its enable predicate
- where: packages/labkit/src/config/enableFunctions.ts:31 (withEnableFunctions)
- scenario: Give a target row a data `.showIf({ path: 'hasSelection', is: true })`, then add an alias whose enable predicate reads the selected object's lock state. With no selection the target hides the alias, but the condition fold checks only the alias node's own visibility and calls its enable predicate before prefs narrows the alias by the target. Building the rail or querying the alias can throw while that control is hidden.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/visible.ts, packages/labkit/src/config/railConditions.ts
- size: function
- cause: visibility guard omits alias target conditions
- confidence: sure

## Importing a section with a switch inside a union leaves other variant fields enabled
- where: packages/labkit/src/config/fromPrefsConditions.ts:110 (sparedToward)
- scenario: In a prefs section gated by `{ path: 'paint.on', is: true }`, put a union leaf `paint` whose current variant has an `on` checkbox and an `opacity` field. With `on` false, prefs spares the switch and disables opacity. The import exempts the union from the section's condition to reach its switch, but applies that condition to none of the variant's other fields.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: distributing a condition around a nested switch only handles object leaves
- confidence: sure

## Changing the suffix on a class-based number unit loses its conversion methods
- where: packages/labkit/src/config/numberNode.ts:45 (NumberNode.suffix)
- scenario: Pass a class instance implementing `PrefFunctionUnit` with prototype methods for `toDisplay` and `fromDisplay`, then call `.suffix('°')`. Prefs explicitly supports prototype methods when resolving units. Spreading the instance to change its suffix removes both methods, so prefs treats the result as a linear unit without a scale and displays an invalid number. The same spread occurs when a suffix was set before `.unit(instance)` and the instance supplies none.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: spreading a unit discards its prototype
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

<!-- done: 12 findings, files read: 13 -->
