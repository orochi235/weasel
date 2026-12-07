## An object’s enable switch stops working when placed under a field heading
- where: packages/prefs-schema/src/status.ts:149 (members), packages/prefs-schema/src/statusAt.ts:141 (statusMatching)
- scenario: An object at `options` has `enableIf: { path: 'options.on' }`, and both `on` and `size` are grouped under a heading declared as a `PrefSection`. With `on` false, both are disabled. Moving `on` directly under `children` makes it editable at the same value path. The heading should leave the switch usable so the object can be turned back on.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: section traversal discards the containing owner's direct switch exemption
- confidence: likely

## An enable switch inside a collection leaves every field of every entry enabled
- where: packages/prefs-schema/src/status.ts:112 (inside), packages/prefs-schema/src/statusAt.ts:163 (statusInside)
- scenario: A group is disabled by `enableIf: { path: 'feature.rows.0.on' }` with a direct list leaf `rows` and object items containing `on` and `size`. The list is spared because it contains the switch. Descending into entries drops the restriction, so `prefStatusAt` enables `feature.rows.0.size` and `feature.rows.1.on`, and the schema walk emits no entry-field disables. The switch exemption should leave unrelated fields disabled.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: list and map traversal resets the switch owner
- confidence: sure

## A status lookup can answer from a union variant the value does not hold
- where: packages/prefs-schema/src/statusAt.ts:171 (statusInside)
- scenario: A fill is currently `{ type: 'radial' }`. Only the linear variant declares `angle`, and its `enableIf` fails. `applyPrefConditions` omits `fill.angle` from its disabled set, but `prefStatusAt('fill.angle')` scans the inactive linear variant and returns disabled. The lookup should stop at the enabled union because the current variant has no such field.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: variant lookup reorders inactive variants instead of excluding them
- confidence: sure

## An alias of an alias ignores a disabled intermediate row
- where: packages/prefs-schema/src/statusAt.ts:201 (prefAliasStatus)
- scenario: An enabled `grid` leaf is linked by `page.quick`, whose page has a false enableIf, and `toolbar.grid` aliases `page.quick`. Both status APIs report `toolbar.grid` enabled and the alias renderer can resolve it to `grid`, so the toolbar accepts changes through the disabled link. The alias status contract requires the leaf it links to and that leaf's ancestors to be enabled too.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: alias resolution retains only the final target path
- confidence: sure

## Dropped empty sections and groups leave stale status paths
- where: packages/prefs-schema/src/status.ts:160 (section), packages/prefs-schema/src/status.ts:202 (group)
- scenario: A non-root empty section has a false showIf. With `keepHidden: true` and default `keepEmpty: false`, the section is pruned, but `hidden` still names it even though that set is documented to name nodes retained in `shown`. The group path behaves the same way, and both leave disabled markers when their enableIf also fails.
- evidence: read
- severity: low
- fix:
- size: line
- cause: status markers are added before the empty-node check
- confidence: sure

## A root condition from one union variant disables another variant’s field in collection entries
- where: packages/prefs-schema/src/status.ts:119 (inside), packages/prefs-schema/src/status.ts:252 (applyPrefEntryConditions)
- scenario: A list holds linear and radial fills. Both variants have `opacity`, but only linear has an `enableIf` on it reading a root setting currently false. The schema pass cannot select a variant at `fills.*` and adds `fills.*.opacity` for linear. The per-entry pass skips root conditions and cannot correct that shared marker. The form ORs the marker into the radial row, disabling its opacity even though its schema declares no condition.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/entry.ts
- size: design
- cause: variant-specific markers are merged into an entry wildcard before the variant is known
- confidence: sure

## Conditions declared on union variant objects are ignored
- where: packages/prefs-schema/src/status.ts:125 (inside), packages/prefs-schema/src/statusAt.ts:173 (statusInside)
- scenario: A union's linear variant is a `PrefObject` with `enableIf: { path: 'advanced' }` and a child `angle`. With linear selected and `advanced` false, the variant's angle is still enabled in both APIs. The same condition on an ordinary object disables its children. A variant-level `showIf` also has no effect on its fields.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: variant traversal enters children without evaluating their owning object
- confidence: sure

## A section and a value field can share one status marker
- where: packages/prefs-schema/src/statusAt.ts:32 (prefSectionPath)
- scenario: An object has a section keyed `edge` and an ordinary value field keyed `#edge`. A false enableIf on the section adds `stroke.#edge` to the disabled set. The form uses that same marker for the independent value field and disables it, although its own status is enabled. The section path is documented to be distinct from every value path.
- evidence: read
- severity: low
- fix: packages/prefs-schema/src/status.ts, packages/ui/src/components/Prefs/objectRows.tsx
- size: design
- cause: the section path marker is also legal in value keys
- confidence: sure

## High decimal precision can make a saved unit throw during display
- where: packages/prefs-schema/src/unit.ts:110 (resolvePrefUnit)
- scenario: In the schema editor, type `101` into Unit places. Its validator accepts every nonnegative integer and saves the change. Rendering a leaf using that unit calls `toFixed(101)` on its finite display value and throws RangeError. The unit's formatter also passes the same precision to `toFixed` through `formatUnit`. Unsupported precision should be rejected as an edit or handled before formatting.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/UnitAttr.tsx
- size: function
- cause: unchecked precision reaches native formatting
- confidence: sure

## Short-decimal affine conversions can store the wrong residual after cancellation
- where: packages/prefs-schema/src/unit.ts:86 (storedOf)
- scenario: Convert a typed `100000000` with scale `1.000000000001` and offset `-100000000`. The exact decimal residual is `0.0001`, but the binary product is already imprecise at the magnitude of the offset, leaving roughly `0.000100001693` after the final rounding. All three inputs fit the 12-place rule for which the helper promises the exact decimal result.
- evidence: read
- severity: low
- fix:
- size: function
- cause: decimal rounding occurs after binary multiplication and cancellation
- confidence: sure

## An accepted suffix can reinterpret the field’s displayed unit
- where: packages/prefs-schema/src/unit.ts:67 (prefUnitAccepts)
- scenario: Edit a unit whose shown suffix is `cm` and add `cm` as an accepted suffix at scale `0.1`. The schema editor permits this. A field with scale `10` displays a stored `20` as `2cm`, but typing `2cm` converts it to a display value of `0.2` and stores `2`. The displayed suffix should identify its own unit, so entering the displayed text should preserve the stored value.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/UnitAttr.tsx
- size: line
- cause: alternate conversion entries overwrite the display suffix's identity mapping
- confidence: sure

## The value arbitrary fails on valid large one-sided numeric ranges
- where: packages/prefs-schema/src/testing/pbt.fixture.ts:209 (valueOf)
- scenario: A test author uses `valueOf` on a number leaf with `min: 2000000` and no max, as with a budget threshold. The helper passes min `2000000` and max `1000000` to fast-check, which rejects the range. The mirror failure affects a max below `-1000000` with no min.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fallback sampling limits ignore the declared opposite bound
- confidence: sure

## The property-test fixture skips all object fields nested under a section
- where: packages/prefs-schema/src/testing/pbt.fixture.ts:198 (fieldsAdmit), packages/prefs-schema/src/testing/pbt.fixture.ts:242 (fieldsOf)
- scenario: Use the shared fixture for an object with a section `appearance` containing a numeric `size`. The value generator iterates the section node as if it were a leaf and generates no `size` field. The predicate also accepts `{ size: 'wrong' }` since it checks only for an `appearance` value key. These helpers should use the same field paths as the value repair walk, which flattens sections.
- evidence: read
- severity: low
- fix:
- size: function
- cause: object field helpers treat section nodes as value leaves
- confidence: sure

## A dotted union tag selects a variant in the picker but leaves status ambiguous
- where: packages/prefs-schema/src/statusAt.ts:114 (prefHeldVariants), packages/prefs-schema/src/union.ts:29 (prefVariantDefault)
- scenario: Set a union's tag to `'meta.type'` and choose radial. The picker writes the literal own key `{ 'meta.type': 'radial' }`, and `prefVariantOf` selects radial. Status constructs `fill.meta.type`, which the default reader resolves as nested keys and finds missing. Status then considers all variants and may disable radial's angle because linear's angle has a failing condition. The status walk should select the same variant as the picker for the value the schema API produces.
- evidence: read
- severity: low
- fix: packages/prefs-schema/src/judge.ts
- size: function
- cause: variant selection uses a literal tag key while status synthesizes a dotted path
- confidence: sure

## Files read

packages/prefs-schema/src/status.ts
packages/prefs-schema/src/statusAt.ts
packages/prefs-schema/src/testing/pbt.fixture.ts
packages/prefs-schema/src/union.ts
packages/prefs-schema/src/unit.ts

<!-- done: 14 findings, files read: 5 -->
