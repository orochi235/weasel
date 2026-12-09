## A matrix popover can clear or unpin a cell after it becomes disabled
- where: packages/labkit/src/controls/MatrixPopover.tsx:72 (MatrixPopover)
- scenario: Open an enabled color cell whose enableIf depends on another config value, then have an external config update make that condition false while leaving the cell visible. MatrixEditor disables its field, but Clear still writes null and Inherit at line 84 can still write AUTO. Both mutations should respect the cell's current enabled state.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: popover actions omit the enabled-state check
- confidence: sure

## Matrix cells omit sibling values needed by encoded controls
- where: packages/labkit/src/controls/MatrixRow.tsx:79 (MatrixRow)
- scenario: An encoded boolean in a column uses a sibling to decide whether it is on or to preserve part of the stored value when toggled. The matrix passes only the stored field value through MatrixSlot into MatrixCell. The encoder receives undefined for siblings, so the switch can show the wrong state and write the wrong value. An encoded enum can likewise show a different option in its closed cell than in MatrixEditor, which supplies siblings.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/MatrixSlot.tsx, packages/labkit/src/controls/MatrixCell.tsx
- size: function
- cause: matrix cell input drops the enclosing config object
- confidence: sure

## Paired and lifted number inputs use the settle policy for sliders
- where: packages/labkit/src/controls/fields.tsx:156 (BareControl)
- scenario: Give a bounded number a pair and configure the lab to settle typed numbers while leaving sliders live. With draftConfig present, typing into the paired spinbutton still sends drafts because labField classifies it as a slider before BareControl changes the rendered control to an input. Without draftConfig, the default live slider policy can send those intermediate typed values directly to the committed writer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: number control changes after commit policy is applied
- confidence: sure

## A dialog body can commit through its inherited source before Done
- where: packages/labkit/src/controls/inDialog.tsx:155 (inDialog)
- scenario: Implement a dialog editor using the supplied LeafContext by calling ctx.source.write(ctx.path, next), then cancel. The write reaches the panel immediately and survives Cancel because the dialog replaces the direct setters but spreads the original source into the body. The inherited ctx.reset callback similarly reaches the real source.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: draft isolation wraps only the direct value setters
- confidence: sure

## The lab source ignores target conditions when resetting a field in an external schema
- where: packages/labkit/src/controls/labSource.ts:93 (createLabConfigSource)
- scenario: A layout panel aliases a field in over whose own group or leaf enableIf is false. Reset the alias target by calling source.reset with its actual path. The schema lookup finds the target in over, but stateAt asks about its path in the layout schema, so reset can overwrite the disabled setting. The source should use the target schema's conditions for target paths.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: state lookup uses the layout schema for external target paths
- confidence: sure

## Custom lab row updater callbacks never receive their siblings
- where: packages/labkit/src/controls/labSource.ts:181 (labRowContext)
- scenario: A custom editor for group.width calls ctx.update((prev, siblings) => siblings?.lock ? prev : 20). It writes 20 even when group.lock is true. The lab wrapper passes only latest to both the committed and draft updater, though LeafContext.update and the underlying source support the sibling object.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: row update wrappers omit the siblings argument
- confidence: sure

## The lab source's reset status disagrees with reset for external paths
- where: packages/labkit/src/controls/labSource.ts:84 (createLabConfigSource)
- scenario: Build a source with a layout schema and an over schema that contains an enabled field with a nondefault value at theme.size. sourceIsAtReset(source, 'theme.size') says true because the returned source has no over property and its own schema lacks that path. Calling source.reset(['theme.size']) nevertheless writes the default because reset privately looks up the path in over.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: external schema is omitted from the returned source
- confidence: sure

## Numeric summaries round unit-bearing values more aggressively than the editor
- where: packages/labkit/src/controls/inDialog.tsx:40 (numberText)
- scenario: Put f.number(0.125).range(0, 1).step(0.001).suffix('s') in a matrix cell. The cell summary uses the unit formatter's two-place default, while the opened slider uses three places from its step and shows 0.125. A summary advertised as showing the field's value should use the field's display precision.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unit-only summary bypasses the field's display policy
- confidence: sure

## Default dialog summaries throw for structured values that contain BigInt
- where: packages/labkit/src/controls/inDialog.tsx:33 (summarizeValue)
- scenario: A standalone ControlPanel gives a custom dialog leaf the value { bytes: 9007199254740993n }. With no custom summary, rendering the closed row throws from JSON.stringify before the dialog can open. A list containing such an object throws through the same serialization at line 27.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unchecked JSON serialization of arbitrary summary values
- confidence: sure

## Files read

packages/labkit/src/controls/MatrixPopover.tsx
packages/labkit/src/controls/MatrixRow.tsx
packages/labkit/src/controls/MatrixSlot.tsx
packages/labkit/src/controls/PanelEditing.stories.tsx
packages/labkit/src/controls/ResetGroup.tsx
packages/labkit/src/controls/boundAction.ts
packages/labkit/src/controls/controlPack.ts
packages/labkit/src/controls/fieldChoices.ts
packages/labkit/src/controls/fields.tsx
packages/labkit/src/controls/inDialog.tsx
packages/labkit/src/controls/index.ts
packages/labkit/src/controls/labSource.ts

<!-- done: 9 findings, files read: 12 -->
