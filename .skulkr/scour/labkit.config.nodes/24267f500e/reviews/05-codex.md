## Sweep options override the field's declared stops and step
- where: packages/labkit/src/config/fieldSweep.ts:40 (fieldSweep)
- scenario: A helper always supplies `{ count: 3 }` as a fallback. For `f.number(1).range(0, 100).stops([1, 10, 100])` it gets `[0, 50, 100]` instead of the declared stops. The same fallback replaces a declared step even though the options are documented for fields with neither.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fallback options take precedence over field annotations
- confidence: sure

## Compound fields reject values that the consumer's rules can resolve
- where: packages/labkit/src/config/compound.ts:105 (itemLeaf)
- scenario: A lab rule sets the kind for an object-valued `f.value({ x: 1 })`. The top-level field resolves with the rule, but putting the same field inside `f.object` or using it as a list item throws during construction, before the consumer's rule chain can run.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: compound construction requires kind inference from built-in rules alone
- confidence: sure

## A union silently overwrites a variant field that shares its tag key
- where: packages/labkit/src/config/compound.ts:195 (compound.union)
- scenario: `f.union('type', { linear: f.object({ type: f.number(1) }) })` accepts the variant and replaces its numeric `type` with `'linear'` in the default. The variant schema still describes that property as a number and the inferred value intersects a numeric field with the string tag. Construction should reject the conflicting key before producing an uninhabitable schema.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unvalidated discriminator collision
- confidence: sure

## Importing a prefs schema drops the root section's conditions
- where: packages/labkit/src/config/fromPrefs.ts:232 (configFromPrefs)
- scenario: Pass a root `PrefSection` with `enableIf: { path: 'on' }` and direct members `on` and `size`. With `on` false, Prefs leaves the switch live and disables `size`; the imported config leaves both live because it walks the root's members without applying the root condition.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: conditions are folded only for sections reached as members
- confidence: sure

## A prefs round trip rebases group-relative conditions to the wrong path
- where: packages/labkit/src/config/fromPrefs.ts:230 (configFromPrefs)
- scenario: A group at `grid` has `enableIf: { from: 'group', path: 'on' }` and a child `grid.on`. Exporting the resolved config and importing it again resolves that condition while the group is still represented as an object leaf. Its test becomes root `on` rather than `grid.on`. The returned schema either fails condition validation or follows an unrelated root switch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: group-relative conditions resolve before marked object leaves become groups
- confidence: sure

## Dotted members merge with groups in only one declaration order
- where: packages/labkit/src/config/fromPrefs.ts:145 (place)
- scenario: Import a dotted member `grid.lines.extra` followed by a marked group `grid` containing a marked subgroup `lines` with `size`. The import throws because the pre-existing synthetic `lines` branch and the declared one have the same key. Put the marked group first and both leaves import successfully.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: branch merge stops at the first shared child key
- confidence: sure

## An ineligible heading marker blocks a later eligible control
- where: packages/labkit/src/config/headingLeaf.ts:21 (headingLeaf)
- scenario: Mark a number and then a switch with `.heading()` in the same named group. The number stays in the body and the switch also stays there because the search stops at the number. The prefs heading selector continues until it finds an eligible marked control and picks the switch.
- evidence: read
- severity: low
- fix:
- size: function
- cause: heading search tests eligibility only after choosing a marker
- confidence: sure

## Overlaying a lab record can erase a trial's own scalar value
- where: packages/labkit/src/config/over.ts:53 (withOverValues)
- scenario: The over schema stores `view.grid` and the instrument has its own scalar `view`, set to `'compact'`. The combined settings record contains the over object's `view` instead of the trial's scalar. The overlay contract says the trial's own value wins.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: default filling replaces a present scalar with an overlay branch
- confidence: sure

## Hydration restores the numeric default for a cleared value stored as null
- where: packages/labkit/src/config/leaves.ts:32 (repairedConfig)
- scenario: Load a stored config with `{ gap: null }` for `f.number(4).clearable()`. A clearable field treats null as unset, but hydration passes it to number repair, which substitutes 4. The field reopens with 4 and the instrument receives 4 instead of the cleared state.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: repair bypasses clearable leaf absence semantics
- confidence: sure

## Importing a section disables the object containing its own switch
- where: packages/labkit/src/config/fromPrefs.ts:116 (sectionLeaves)
- scenario: A section declares `enableIf: { path: 'grid.on' }` and directly contains an object leaf `grid` with boolean field `on`. Prefs keeps the object editor and that field accessible when off. The imported config attaches the gate to the entire object row, so the user cannot open it to turn the section back on.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: switch exemption checks only exact leaf paths
- confidence: sure

## A zero-height curve range produces non-finite plot coordinates
- where: packages/labkit/src/config/curveNode.ts:11 (CurveNode.range)
- scenario: `f.curve([0, 0, 1, 0]).range(0, 0)` passes the shared bounds check and draws a curve with a zero-height model range. Converting either endpoint to plot coordinates divides zero by zero, so the editor gets NaN coordinates. The builder should reject the degenerate range or the editor should render it as a fixed ordinate.
- evidence: read
- severity: low
- fix:
- size: line
- cause: numeric bounds validation permits equality but the curve transform requires a nonzero span
- confidence: sure

## A sweep throws when a number explicitly declares no snap stops
- where: packages/labkit/src/config/fieldSweep.ts:40 (fieldSweep)
- scenario: `fieldSweep(f.number(0).range(0, 10).step(1).stops([]))` throws because it hands an empty array to `valuesSweep`. With no stops the slider still moves by the declared step, which should also supply the sweep.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty stops array is treated as a populated discrete domain
- confidence: sure

## A sweep visits stops outside the slider's range
- where: packages/labkit/src/config/fieldSweep.ts:41 (fieldSweep)
- scenario: Narrow a reusable number field to `range(0, 10)` while retaining `stops([0, 5, 20])`. The slider drops 20 from its reachable stops, but a sweep emits 20 and can feed a state the control cannot reach.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the sweep uses raw stop annotations rather than reachable stops
- confidence: sure

## Over access returns encoded storage values in place of control values
- where: packages/labkit/src/config/over.ts:73 (useOverAccess)
- scenario: The over schema has an encoded checkbox whose stored value is the string `'off'` and whose decoder returns false for that string. The panel shows an unchecked box, but `over.read(path)` returns the truthy string even though its contract promises the value the control shows.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: stored-value reader is exposed without the decoding layer
- confidence: sure

## Over access reports a numeric default for an unset clearable field
- where: packages/labkit/src/config/over.ts:73 (useOverAccess)
- scenario: An over-schema number has default 4 and is clearable. After it is cleared, the panel displays an empty input, while `over.read(path)` returns 4 because the reader substitutes the default for an absent stored value.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/judge.ts
- size: line
- cause: unset-value reading ignores clearability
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

<!-- done: 15 findings, files read: 11 -->
