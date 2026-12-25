## A custom-rendered heading candidate blocks the next eligible control
- where: packages/labkit/src/config/headingLeaf.ts:30 (headingLeaf)
- scenario: Mark two boolean rows with .heading() and give the first a custom renderer. The first cannot fit, yet it blocks the second and the warning credits the first with taking the heading. The second is the first eligible control and should occupy the heading.
- evidence: read
- severity: medium
- size: line
- cause: candidate selection ignores custom rendering
- confidence: sure

## An external map is merged into a trial map when the external schema is a section
- where: packages/labkit/src/config/over.ts:63 (withOverValues)
- scenario: Use a PrefSection as over with a colors map, store { b: 'blue' } in the lab, and hold { a: 'red' } at colors in the trial. The combined config contains both entries. The same schema as a PrefGroup preserves the trial's map whole, as the merge contract requires.
- evidence: read
- severity: medium
- size: line
- cause: section schemas are discarded before the merge
- confidence: sure

## A switch inside a nested prefs section disables itself after conversion
- where: packages/labkit/src/config/fromPrefsConditions.ts:151 (sectionLeaves)
- scenario: A Look section with enableIf reading lit contains a More section with lit and gain. Start with lit false. Prefs keeps lit enabled so the user can turn it on, as status.switch.test.ts verifies. Conversion carries Look's condition into More as an unconditional ancestor requirement, so both imported rows are disabled.
- evidence: read
- severity: medium
- size: design
- cause: flattening drops switch exemptions for ancestor sections
- confidence: sure

## Trial snapshots drop external preferences declared with dotted keys
- where: packages/labkit/src/config/over.ts:101 (heldBy)
- scenario: Declare a PrefSection member named 'view.grid', then write it through the lab's default over setter. The setter stores { view: { grid: true } }. The snapshot filter probes for a schema child named view, finds none and drops the external value, even though the preference reader resolves 'view.grid'.
- evidence: read
- severity: medium
- size: function
- cause: snapshot filtering matches schema keys against individual value segments
- confidence: sure

## External object fields are skipped when applying Auto writes
- where: packages/labkit/src/config/leaves.ts:47 (configLeafAt)
- scenario: Given an over schema with an object leaf stroke and numeric field width, call applyConfigWrite with AUTO at 'stroke.width'. The local schema can recognize that field via schemaNodeAt, but the over fallback uses prefLeafAt, which stops at stroke. The write leaves the auto paths unchanged.
- evidence: read
- severity: medium
- size: function
- cause: external lookup stops at the outer leaf
- confidence: sure

## A sweep omits the slider's declared infinity stop
- where: packages/labkit/src/config/fieldSweep.ts:44 (fieldSweep)
- scenario: Sweep f.number(0).range(0, 10).step(5).endless('never'). The slider can write Infinity at its extra stop, but the field sweep produces only 0, 5 and 10. A sweep over the field's offered values misses its explicitly declared 'never' setting.
- evidence: read
- severity: low
- size: function
- cause: sweep construction ignores endless bounds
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
