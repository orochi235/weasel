## Compound builders reject values before the schema's inference rules can run

- where: packages/labkit/src/config/compound.ts:106 (itemLeaf)
- scenario: A lab supplies a rule that assigns a kind to an array of objects. A top-level f.value with that default reaches the rule, but putting the same f.value in an f.object field throws during construction, before the lab's rule chain can resolve it.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: eager builtin-only inference
- confidence: sure

## Alias rows ignore kind renderers and dialogs that layout treats as active

- where: packages/labkit/src/config/drawsOwn.ts:22 (drawsOwn)
- scenario: Give a panel a controls.alias renderer or attach a dialog to an alias. The layout and ControlRow's generic custom checks recognize the override, but ControlRow's alias branch only checks path renderers before following the target. The override does not draw and the target can be laid out differently because of it.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlRow.tsx
- size: line
- cause: inconsistent custom renderer lookup for aliases
- confidence: sure

## Conditions on the root prefs section disappear on import

- where: packages/labkit/src/config/fromPrefs.ts:232 (configFromPrefs)
- scenario: Import a root PrefSection with enableIf reading an Advanced switch, or showIf reading an app setting through the over schema. PrefsForm honors the root condition, but f.prefs passes only the root's members to shapeOf, so the imported panel leaves the rows enabled or visible regardless of the condition.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: root section bypasses condition propagation
- confidence: sure

## Import can disable the compound field that turns its section back on

- where: packages/labkit/src/config/fromPrefs.ts:118 (sectionLeaves)
- scenario: A section contains an object leaf named view and has enableIf reading view.enabled. With enabled false, PrefsForm keeps the way to that field editable and disables the other fields. The imported schema adds the condition to the entire view row, so the user cannot open its editor to turn the section back on.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: switch exemption checks only exact leaf paths
- confidence: sure

## A dotted member can falsely collide with a group that has disjoint children

- where: packages/labkit/src/config/fromPrefs.ts:147 (place)
- scenario: A prefs schema puts a dotted leaf at view.grid.color and then defines a marked view group with its own grid group containing opacity. All value paths are distinct, but placing view throws a duplicate-member error because both grid branches exist. Moving the marked view group first allows the same input paths to import.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shallow merge of synthesized branches
- confidence: sure

## A sweep can emit stops that its numeric control cannot reach

- where: packages/labkit/src/config/fieldSweep.ts:40 (fieldSweep)
- scenario: Reuse stops [0, 50, 100] on a number whose range has narrowed to 0–80. Prefs clamps the last stop to 80, but fieldSweep supplies 100 to the Sequence or scrubber drawing the field's values.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: raw stops bypass control bounds
- confidence: sure

## An empty stop list makes an otherwise sweepable field throw

- where: packages/labkit/src/config/fieldSweep.ts:40 (fieldSweep)
- scenario: Build f.number(0).range(0, 10).step(1).stops([]), for example from a list of milestones filtered down to none. The control still offers its ordinary steps, but fieldSweep sends the empty list to valuesSweep, which throws instead of walking those steps.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty arrays treated as available choices
- confidence: sure

## A noncompact heading marker prevents a later eligible control from lifting

- where: packages/labkit/src/config/headingLeaf.ts:21 (headingLeaf)
- scenario: A section's number row and subsequent boolean row are both marked heading, as can happen when importing or editing a prefs schema. Prefs' heading picker skips the number and puts the boolean in the heading. Labkit picks the number first, rejects it, and leaves both controls in the body.
- evidence: read
- severity: low
- fix:
- size: function
- cause: marker selection happens before eligibility filtering
- confidence: sure

## Settings can substitute a shared preference for a cleared trial value

- where: packages/labkit/src/config/over.ts:53 (withOverValues)
- scenario: An instrument owns a clearable size field and the over schema also defines size. After the trial clears its size to undefined while the lab's value is 12, the Settings path fills the trial's existing key with 12. The trial owns the field and its cleared state should win.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: defaults merge conflates explicit undefined with missing
- confidence: sure

## A union variant accepts a discriminator field whose edits are discarded

- where: packages/labkit/src/config/compound.ts:195 (compound.union)
- scenario: Build a union tagged type and pass a linear object variant with a string field also named type, such as when reusing an existing object schema. The constructor replaces the field's default with linear but retains its field editor. The union renderer forces the original tag back on every write, so edits to the field are silently discarded. The declaration should reject the conflicting field.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no validation of reserved discriminator key
- confidence: sure

## A constant curve range produces invalid plot coordinates

- where: packages/labkit/src/config/curveNode.ts:11 (CurveNode.range)
- scenario: Build f.curve([0, 0.5, 1, 0.5]).range(0.5, 0.5) to constrain the curve to a constant. The builder accepts it and passes the equal endpoints to the plot, where modelToPlot divides 0 by 0 for every point's y. The points cannot draw or be edited normally. The curve builder should reject the degenerate range or explicitly support it.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Plot2D/geometry.ts (if supporting constant ranges)
- size: line
- cause: numeric bound validation allows zero plot span
- confidence: sure

## Hydration resets null clearable values to their numeric defaults

- where: packages/labkit/src/config/leaves.ts:32 (repairedConfig)
- scenario: Hydrate a saved snapshot with gap: null against f.number(4).clearable(). The field normally interprets null as cleared, and labkit's settings JSON represents a clear as null. The repair pass instead changes null to 4, reopening the trial with its gap restored.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: repair treats a cleared value as an invalid number
- confidence: sure

## An instrument reads the default of a cleared shared number

- where: packages/labkit/src/config/over.ts:73 (useOverAccess)
- scenario: A shared prefs number has clearable: true and a default of 4. After clearing it, the field displays empty, while the instrument's over.read(path) returns 4. prefReader substitutes the default for both null and undefined even when the control treats them as clear.
- evidence: read
- severity: medium
- fix: packages/prefs-schema/src/judge.ts
- size: function
- cause: shared prefs reader ignores clearable state
- confidence: sure

## Lifting an automatic field into a heading removes its auto toggle

- where: packages/labkit/src/config/headingLeaf.ts:28 (headingLeaf)
- scenario: Mark a boolean as heading and enable automatic resolution with .auto(() => true). The ordinary row offers a label that switches between auto and pinned. The lifted control uses BareControl and removes that row, so the user cannot switch the field back to auto through the panel after editing.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelHeadings.tsx (if giving the heading auto controls)
- size: function
- cause: heading eligibility ignores behavior supplied by the row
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

<!-- done: 14 findings, files read: 11 -->
