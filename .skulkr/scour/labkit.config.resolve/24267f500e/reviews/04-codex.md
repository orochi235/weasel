## Param keys containing dots compile into unreachable controls
- where: packages/labkit/src/config/params.ts:55 (shapeFor)
- scenario: A library describes a numeric param keyed "grid.size" in its plain ParamShape. The generated default and schema both store a literal key, but the panel reads and writes two segments. The control cannot access its declared value. The conversion should support the key or reject it before building an unusable schema.
- evidence: read
- severity: low
- fix: packages/labkit/src/config/resolve.ts, packages/labkit/src/config/builder.ts
- size: design
- cause: unvalidated delimiter in schema keys
- confidence: sure

## Schema lookup misses object fields wrapped in layout sections
- where: packages/labkit/src/config/path.ts:105 (schemaNodeAt)
- scenario: A prefs-backed object at "style" wraps its "width" field in a named section. The value path is still "style.width", but the lookup checks only immediate children and rejects the section wrapper, so callers that inspect this field see it as undefined.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: layout sections are not traversed transparently
- confidence: sure

## Filling defaults replaces an explicitly stored Auto value for an object
- where: packages/labkit/src/config/path.ts:84 (fillConfigDefaults)
- scenario: A caller gives a compound control an object default and stores the exported AUTO sentinel at that path. Filling defaults sees a plain-record default and substitutes an empty record for the sentinel, returning the pinned object instead of the stored Auto value.
- evidence: read
- severity: low
- fix:
- size: function
- cause: any non-record stored value is treated as a missing branch
- confidence: sure

## Copying sparse default arrays makes empty slots into values
- where: packages/labkit/src/config/path.ts:51 (copyTree)
- scenario: A custom leaf defaults to an array of fixed length with slots filled on demand. Schema defaults generation turns every hole into an own undefined element, so callbacks such as forEach visit those positions in the copy although they skip them in the declared default.
- evidence: read
- severity: low
- fix:
- size: line
- cause: array iteration materializes holes
- confidence: sure

## Rail verdicts overlook the external target of an alias
- where: packages/labkit/src/config/railConditions.ts:141 (configVerdict)
- scenario: A lab defines a sectioned alias to an external preferences leaf with an enableIf that is currently false. The panel checks the external target and disables the alias. The rail verdict calls applyPrefConditions without the external alias schema or its judge, so no disabled path is produced for the alias.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: alias target context dropped from the condition walk
- confidence: sure

## Rail eagerly calls enable predicates that a disabled ancestor would short-circuit
- where: packages/labkit/src/config/railConditions.ts:47 (withFunctions)
- scenario: A group is disabled by a function until a selection exists. A child predicate checks a field of the selected object and relies on the ancestor gate. The panel stops asking enable predicates after the disabled ancestor. Building the rail with no selection instead invokes the child predicate and throws.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: eager predicate folding before ancestor status is known
- confidence: sure

## Group-relative action state passes validation but reads from the root
- where: packages/labkit/src/config/resolve.ts:83 (resolveConfigSchema)
- scenario: An action inside "tools" has activeIf { from: "group", path: "armed", is: true } supplied by a rule or prefs schema. Validation resolves the reference to "tools.armed" internally, then the returned schema still holds the unresolved reference. ControlPanel's isRowActive sends it directly to prefJudge, so "tools.armed" can be true and the action still reads unpressed.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/visible.ts
- size: function
- cause: validation normalizes conditions on a temporary tree
- confidence: sure

## Default labels lose word breaks after accented letters
- where: packages/labkit/src/config/rules.ts:8 (titleCase)
- scenario: A camel-case parameter key such as "caféSize" gets the default label "Cafésize". The same capitalization boundary in "cafeSize" generates two words.
- evidence: read
- severity: low
- fix:
- size: line
- cause: camel-case boundaries recognize only ASCII letters
- confidence: sure

## Sectioned groups lose their rail entries
- where: packages/labkit/src/config/sectionTree.ts:184 (sectionTree)
- scenario: A default f.group called Cards is assigned to the root section View. The adapter promises an indented rail item, but copying Cards unchanged under View puts it at a depth where PrefsForm defaults it to an inline subsection. View is the only rail entry unless the author separately sets Cards to page.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: group placement changes without preserving its rail role
- confidence: sure

## Hiding one section renames another section with a colliding slug
- where: packages/labkit/src/config/sectionTree.ts:191 (sectionTree)
- scenario: The rail has sections "Hold on" and "Hold-on", whose keys start as "hold-on" and "hold-on-2". When a setting hides every row of the first section, the second gets "hold-on". A PrefsForm which kept "hold-on" selected now opens a different section under the same identity. Nested section keys can also change when a hidden child frees a slug.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: section identity allocated from visible nodes only
- confidence: sure

## Rail alias paths still point at the original tree
- where: packages/labkit/src/config/sectionTree.ts:180 (sectionTree)
- scenario: An alias points to "gain" and both the alias and gain are placed in a section named Audio. The rail schema holds the target at "audio.gain", while the alias still names "gain", so PrefsForm over the returned group cannot resolve the target and draw its control.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/railConditions.ts
- size: function
- cause: value paths are moved without rebasing alias references
- confidence: sure

## Deleted map entries return when a trial is loaded
- where: packages/labkit/src/config/path.ts:86 (fillConfigDefaults)
- scenario: An instrument defaults an f.map to { main: 1, extra: 2 }. The user deletes "extra" and saves the trial. Hydration merges the stored map with the default and recreates "extra", discarding the user's deletion.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/hydrate.ts, packages/labkit/src/trial/trialOps.ts
- size: design
- cause: recursive filling cannot distinguish config branches from map leaf values
- confidence: sure

## Rail conditions cannot read a concrete list entry
- where: packages/labkit/src/config/railConditions.ts:140 (configVerdict)
- scenario: A schema enables a row with { path: "stops.0", above: 0 } and has a numeric list whose first entry is 1. Schema validation accepts the index as a numeric leaf, but the rail condition reader uses configValueAt, which stops at the array and returns undefined. The positive comparison fails and the row is disabled.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/visible.ts
- size: function
- cause: condition validation accepts list indices but the value reader only descends into records
- confidence: sure

## Rail actions are called without their config writer
- where: packages/labkit/src/config/sectionTree.ts:180 (sectionTree)
- scenario: A sectioned Reset button is declared with f.action(({ setConfig }) => setConfig("gain", 1)). Its returned rail leaf is passed to PrefsForm, which calls run with only the rail path. Pressing the button calls an undefined setConfig and the setting stays unchanged.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/boundAction.ts
- size: design
- cause: raw labkit action callback is passed to a prefs action host
- confidence: sure

## Scoped controls lose their selector when it moves under a section
- where: packages/labkit/src/config/sectionTree.ts:180 (sectionTree)
- scenario: A numeric leaf uses .per("mode"), and the mode enum is in the Appearance section. The rail schema exposes the enum at "appearance.mode" but the scoped leaf still names "mode". PrefsForm cannot find the selector or draw the controls for its options.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: scope selector paths and their stored keys are left in config coordinates
- confidence: sure

## Files read

packages/labkit/src/config/params.fixtures.ts
packages/labkit/src/config/params.ts
packages/labkit/src/config/path.ts
packages/labkit/src/config/railConditions.ts
packages/labkit/src/config/resolve.ts
packages/labkit/src/config/rules.ts
packages/labkit/src/config/sectionTree.ts

<!-- done: 15 findings, files read: 7 -->
