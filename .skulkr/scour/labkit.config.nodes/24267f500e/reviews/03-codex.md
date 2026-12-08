## Compound builders reject nested values before custom inference rules can run
- where: packages/labkit/src/config/compound.ts:106 (itemLeaf)
- scenario: Supply a lab rule that infers an app-specific kind for a Date default and declare `f.object({ date: f.value(new Date()) })`. The object builder throws using only built-in rules before the schema can resolve with the lab rule. The same rule can infer that kind for a top-level value.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/resolve.ts
- size: design
- cause: eager nested leaf inference
- confidence: sure

## A union variant can declare a field that conflicts with its discriminator
- where: packages/labkit/src/config/compound.ts:195 (compound.union)
- scenario: Build `f.union('type', { linear: f.object({ type: f.number(0) }) })`. The call is accepted, but the inferred type requires the same field to be both a number and the string `linear`. The default overwrites the numeric field with the tag while the variant still describes it as numeric. A conflicting declaration should be rejected.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unchecked discriminator collision
- confidence: sure

## An empty stops list prevents a bounded number from sweeping by its step
- where: packages/labkit/src/config/fieldSweep.ts:41 (fieldSweep)
- scenario: Pass `f.number(0).range(0, 10).step(1).stops([])`, as when stop markers are dynamically filtered out. The slider offers the full stepped range, but the sweep tries to walk the empty stop list and throws. With zero stops it should use the same range and step as a field with no stops.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: empty stops treated as a sweep domain
- confidence: sure

## Imported prefs ignore the root section's conditions
- where: packages/labkit/src/config/fromPrefs.ts:232 (configFromPrefs)
- scenario: Import a PrefSection whose root has `enableIf: { path: 'on', is: true }` and whose members include `on` and `amount`. With `on` false, PrefsForm disables Amount and leaves On operable. The lab panel leaves both operable because conversion starts inside the root and never folds in its condition. Root visibility conditions are dropped the same way.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: root bypasses section condition handling
- confidence: sure

## Importing a section can disable the object field that turns it on
- where: packages/labkit/src/config/fromPrefs.ts:116 (sectionLeaves)
- scenario: A named section has `enableIf: { path: 'settings.on', is: true }` and directly contains an object leaf `settings` with fields `on` and `amount`. When On is false, PrefsForm keeps the path to On operable and disables Amount. The imported config applies the condition to the whole object because its path is only `settings`, disabling On as well.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: section switch exemption matches only exact leaf paths
- confidence: sure

## A heading lift removes a boolean or enum's Auto toggle
- where: packages/labkit/src/config/headingLeaf.ts:28 (headingLeaf)
- scenario: Mark an enum mode `.auto(resolve).heading()` in a section. The eligibility check lifts it from the row into a bare control that can write an option but exposes no way to return to Auto. The same occurs for a compact Auto control lifted because its label repeats the heading.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelHeadings.tsx
- size: function
- cause: heading eligibility ignores auto behavior
- confidence: sure

## Writing a list entry through the lab's in-memory over store replaces the list with an object
- where: packages/labkit/src/config/over.ts:35 (useKeptOver)
- scenario: With no supplied store, write `phases` as a list through OverAccess, then write `phases.0`. The path writer discards the array when descending into it and stores a plain object with key `0`, losing the other entries. The over schema's reader and ownership lookup both support list entry paths.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useTrialWrites.ts
- size: function
- cause: record-only path writer used for prefs values
- confidence: sure

## A shared record can replace a trial's own value at the same path
- where: packages/labkit/src/config/over.ts:53 (withOverValues)
- scenario: A trial's schema holds a numeric `mode` with value `2`, and the over schema holds an object at `mode` with a stored value `{ name: 'fast' }`. The trial action's merged config sees the shared object even though ownership of the overlapping path is the trial's. The merge treats the trial's scalar as a missing record.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: defaults merge discards non-record overrides
- confidence: sure

## Sweep sampling options override the field's declared stops and step
- where: packages/labkit/src/config/fieldSweep.ts:41 (fieldSweep)
- scenario: Give a number with `.stops([0, 10, 100])` to a caller that supplies a fallback `{ count: 5 }` for fields without sampling metadata. It walks evenly spaced values instead of the three declared stops. A declared `.step()` is similarly bypassed, despite the options being documented for fields declaring neither.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fallback options given precedence over field annotations
- confidence: sure

## An infinite curve step causes edits to write NaN coordinates
- where: packages/labkit/src/config/curveNode.ts:16 (CurveNode.step)
- scenario: A caller computes the snap increment by dividing the y span by a user-configured division count of zero and passes Infinity to `.step()`. The builder accepts it. The curve field's snap calculation multiplies zero quanta by Infinity and writes NaN for y on an edit. The invalid increment should be rejected before the control can corrupt the curve.
- evidence: read
- severity: low
- fix:
- size: line
- cause: nonfinite snap increment accepted
- confidence: sure

## Dotted object field keys create defaults the control cannot update in place
- where: packages/labkit/src/config/compound.ts:172 (compound.object)
- scenario: Declare `f.object({ 'nib.angle': f.number(30) })`. The default has a literal `'nib.angle'` property. The prefs object control interprets that field key as a dotted path and editing it writes `nib.angle` into a nested object, leaving the typed literal property at 30. The builder should produce a consistent value shape or refuse dotted keys.
- evidence: read
- severity: low
- fix:
- size: function
- cause: literal keys in defaults and path keys in controls
- confidence: sure

## A bounded clearable number cannot be cleared from its slider readout
- where: packages/labkit/src/config/numberNode.ts:26 (NumberNode.clearable)
- scenario: Declare `f.number(4).range(0, 10).clearable().placeholder('Automatic')`. The built-in rule selects a slider. Clearing its editable readout and committing leaves the old number in place because the slider ignores empty input and never forwards the clear callback. The clearable declaration promises that emptying the field writes undefined.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/rules.ts, packages/ui/src/components/Properties/NumberControls.tsx
- size: function
- cause: slider selection bypasses clear handling
- confidence: sure

## Hydration turns an explicitly empty clearable number back into its default
- where: packages/labkit/src/config/leaves.ts:32 (repairedConfig)
- scenario: Load a saved config containing `{ gap: null }` for `f.number(4).clearable()`, such as a JSON import using null for the cleared field. The control treats null as empty before saving, but hydration repairs it to 4. The cleared value should read as empty after hydration too.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: repair only skips undefined absence
- confidence: sure

## Files read

packages/labkit/src/config/compound.ts
packages/labkit/src/config/curveNode.ts
packages/labkit/src/config/declarationEmit.fixture.ts
packages/labkit/src/config/drawsOwn.ts
packages/labkit/src/config/fieldSweep.ts
packages/labkit/src/config/fromPrefs.ts
packages/labkit/src/config/headingLeaf.ts
packages/labkit/src/config/index.ts
packages/labkit/src/config/leaves.ts
packages/labkit/src/config/numberNode.ts
packages/labkit/src/config/over.ts

<!-- done: 13 findings, files read: 11 -->
