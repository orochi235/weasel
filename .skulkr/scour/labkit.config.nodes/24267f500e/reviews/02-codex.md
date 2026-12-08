## Sweep fallback options override a number field's declared control values
- where: packages/labkit/src/config/fieldSweep.ts:40 (fieldSweep)
- scenario: Sweep a field with range 0–100 and stops 1, 10, 100 using a shared fallback of `{ count: 3 }`. The sweep offers 0, 50, 100 instead of the stops. A declared step of 20 is likewise overridden by the fallback count. The options are documented as applying only when the field declares neither step nor stops.
- evidence: read
- severity: medium
- size: function
- cause: fallback options take precedence over field annotations
- confidence: sure

## A nested config field can throw before the lab's inference rules run
- where: packages/labkit/src/config/compound.ts:90 (itemLeaf)
- scenario: A lab rule assigns a kind to an `f.value({ x: 1 })`. The value resolves as a top-level leaf, but putting it under `f.object({ point: f.value({ x: 1 }) })` throws while building the object. The eager pass has only built-in rules and rejects the field before the configured rule chain can see it.
- evidence: read
- severity: medium
- size: design
- cause: eager nested inference treats a provisional kind as final
- confidence: sure

## A union variant can declare a field that overwrites its discriminant
- where: packages/labkit/src/config/compound.ts:192 (compound.union)
- scenario: Build `f.union('type', { linear: f.object({ type: f.number(1) }) })`. Its default has `type: 'linear'` at runtime despite the inferred intersection requiring that same field to be a number. The numeric field also remains in the variant's editable children, so editing it can write a number over the tag and leave the union with no matching variant. The builder should reject a field sharing the tag's key.
- evidence: read
- severity: medium
- size: function
- cause: variant fields and the discriminant share a key without collision checking
- confidence: sure

## Imported prefs discard conditions on the root section
- where: packages/labkit/src/config/fromPrefs.ts:232 (configFromPrefs)
- scenario: Import a root prefs section with `showIf: { path: 'enabled', is: true }`, a boolean `enabled` initially false, and a number `size`. The prefs status walk hides the rows under the root. The config converter starts with the root's members and loses its condition, leaving the rows visible. The same loss affects a root `enableIf`.
- evidence: read
- severity: medium
- size: function
- cause: root section is bypassed during condition propagation
- confidence: sure

## An imported section can disable the switch inside its object leaf
- where: packages/labkit/src/config/fromPrefs.ts:116 (sectionLeaves)
- scenario: A section enabled by `{ path: 'settings.enabled', is: true }` directly contains an object leaf `settings` with a false `enabled` field. Prefs keeps the way to that field editable while disabling the other fields. Importing the section puts its condition on the whole object row, since only an exact path match is exempted, so its switch cannot turn the section back on.
- evidence: read
- severity: medium
- size: design
- cause: flattening a section condition loses the owning section's switch exemption through an object leaf
- confidence: sure

## Object builders put dotted field defaults at keys their controls cannot read
- where: packages/labkit/src/config/compound.ts:171 (compound.object)
- scenario: Build `f.object({ 'offset.x': f.number(3) })`. The initial value is `{ 'offset.x': 3 }`, but prefs reads the field as the nested path `offset.x`. Editing it to 5 adds `offset: { x: 5 }` and leaves the original literal key at 3. The instrument and editor now read different values for the same field.
- evidence: read
- severity: medium
- size: design
- cause: the builder treats dotted keys as literal while prefs treats them as paths
- confidence: sure

## A custom alias renderer is classified as active even when the alias never draws it
- where: packages/labkit/src/config/drawsOwn.ts:21 (drawsOwn)
- scenario: Give the panel a renderer keyed by the `alias` kind, with a normal alias pointing to a boolean. `drawsOwn` reports that the alias has a custom renderer, but `ControlRow` only lets a path-specific renderer override alias forwarding. It renders the target's usual boolean control and the supplied alias renderer is never called.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlRow.tsx
- size: line
- cause: alias forwarding and custom-renderer detection use different precedence
- confidence: sure

## Editing a list entry through locally kept over values destroys its list
- where: packages/labkit/src/config/over.ts:35 (useKeptOver)
- scenario: With no external `over` store, write `[10, 20]` to a prefs list path `sizes` and then write 30 to `sizes.1`. The writer replaces the array with the plain object `{ '1': 30 }`, losing entry 0 and the list shape. The prefs reader supports paths into a list and expects that same path to address its second entry.
- evidence: read
- severity: medium
- size: function
- cause: the over writer uses a plain-record-only dotted path setter
- confidence: sure

## Clearing an overlapping trial value exposes the lab's value instead
- where: packages/labkit/src/config/over.ts:53 (withOverValues)
- scenario: An instrument declares a clearable `size` that the over schema also declares. Clear it so the trial owns `size: undefined` while the lab holds `size: 20`. Writes still go to the trial, but the combined config reads 20. An explicitly cleared trial value should keep the trial's precedence.
- evidence: read
- severity: medium
- size: function
- cause: merging stored values treats explicit undefined as a missing key
- confidence: sure

## An ineligible marked row prevents a later eligible control from filling the heading
- where: packages/labkit/src/config/headingLeaf.ts:21 (headingLeaf)
- scenario: In one section mark both a number and a boolean with `.heading()`, putting the number first. The number is warned about and stays a row, but the following boolean also stays a row. Prefs selects the first eligible marked control, so the same schema data puts the boolean in the heading there.
- evidence: read
- severity: low
- size: function
- cause: selection stops at the first marked leaf before checking eligibility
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

<!-- done: 10 findings, files read: 11 -->
