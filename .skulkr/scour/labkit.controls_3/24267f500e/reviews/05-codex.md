## Alias dialog and kind renderer overrides are bypassed
- where: packages/labkit/src/controls/ControlRow.tsx:111 (ControlRow)
- scenario: Give an alias of a number its own .dialog, or supply a renderer keyed by alias kind. The row resolves the target and looks up the target's renderer instead, so the alias's own editor never opens or renders. A path renderer on that same alias does take effect.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: alias dispatch checks a narrower set of overrides than custom row dispatch
- confidence: sure

## A late write from a canceled dialog can change the next draft
- where: packages/labkit/src/controls/DraftDialogRow.tsx:37 (DraftDialogRow)
- scenario: A dialog body schedules an asynchronous edit, then the user clicks Cancel and reopens the row before it finishes. When the old body's setter runs, the shared open ref is true again and the old result enters the new draft. Done can save that result even if the user made no edit in the second dialog.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: the write guard tracks open state without identifying the opening
- confidence: sure

## Matrix switches read and write encoded values without sibling settings
- where: packages/labkit/src/controls/MatrixCell.tsx:65 (MatrixCell)
- scenario: Put a boolean imported from prefs in a matrix and give it an encoding that uses a sibling to interpret or write its stored value. Its switch receives undefined for siblings, so it can show the wrong state, write the wrong representation, or throw if the codec requires the sibling. Enum cell summaries also read without siblings even though the open enum editor supplies them.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/MatrixSlot.tsx, packages/labkit/src/controls/MatrixRow.tsx
- size: function
- cause: compact cells omit the containing config object from field state
- confidence: sure

## Matrix cells discard custom summaries for booleans and colors
- where: packages/labkit/src/controls/MatrixCell.tsx:78 (MatrixCell)
- scenario: Supply ControlMatrixRow.summary to display Yes/No for a boolean or a name for a color. The callback is never called and the matrix always shows the built-in switch or swatch, even though the row summary API promises to override the built-in reading.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: summary override is applied only to the generic button branch
- confidence: sure

## Matrix enum popovers bypass the leaf's custom editor
- where: packages/labkit/src/controls/MatrixEditor.tsx:62 (MatrixEditor)
- scenario: Use an enum with .render or .dialog in a matrix. The cell opens a built-in enum selector, and choosing an option writes immediately and closes it. The declared editor never runs, so a dialog's draft or commit logic is skipped.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: enum placement is special-cased before custom row dispatch
- confidence: sure

## An open matrix editor can keep using a replaced leaf
- where: packages/labkit/src/controls/MatrixEditor.tsx:44 (MatrixEditor)
- scenario: Open a numeric cell, then rerender the matrix with a new schema at the same path that lowers its upper bound from 100 to 10. The matrix refreshes open.cell, but its non-enum editor still renders open.leaf captured when the popover opened, so the user can enter 50 against the old bounds.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: the editor selects the saved node instead of the live cell node
- confidence: sure

## An alias of an action group draws an unwired row
- where: packages/labkit/src/controls/ControlRow.tsx:114 (ControlRow)
- scenario: Import a prefs schema containing an actions leaf with registered buttons and an alias to that leaf. The direct row renders the buttons. The alias goes directly to LeafRow, which only special-cases single actions and gets null from labField for actions, so it renders UnwiredRow instead.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: action group dispatch happens before alias resolution
- confidence: sure

## An alias of an action in an external schema loses its pressed state
- where: packages/labkit/src/controls/ControlRow.tsx:185 (ActionRow)
- scenario: Draw a layout alias over another schema containing an action whose activeIf currently holds. The aliased button is unpressed because ActionRow asks isRowActive for the target path in the layout schema, where that action is missing. The alias target API already computes the condition in the external schema.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: pressed-state lookup ignores the resolved alias target schema
- confidence: sure

## Matrix switches and inline color pickers allow writing read-only settings
- where: packages/labkit/src/controls/MatrixCell.tsx:78 (MatrixCell)
- scenario: Import a prefs boolean or color with readout: true. Its normal property control is read-only, but clicking its matrix switch or choosing a color calls setConfig. The cell uses the decoded field's value and writer but ignores its readOnly flag.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: native inline controls bypass the field's read-only state
- confidence: sure

## Matrix numeric summaries round ordinary typed decimals to integers
- where: packages/labkit/src/controls/MatrixCell.tsx:21 (summaryOf)
- scenario: Put a plain f.number(0.25).input() with no display or step override in a matrix. The typed editor uses full precision and holds 0.25, but the compact summary applies stepDisplay and displays 0. Different values that round to the same integer look identical in the matrix.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: the compact summary applies slider formatting to typed controls
- confidence: sure

## Disabled curve rows drop the schema's explanation
- where: packages/labkit/src/controls/CurveRow.tsx:33 (CurveRow)
- scenario: Give a curve leaf a disabledReason in the resolved schema and an enableIf that becomes false. The plot and buttons correctly stop accepting input, but the row's help has no disabled reason because CurveRow forwards only the disabled flag.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: curve row omits the leaf's disabledReason
- confidence: sure

## Files read

packages/labkit/src/controls/ControlPanelHeading.stories.tsx
packages/labkit/src/controls/ControlPanelMotif.stories.tsx
packages/labkit/src/controls/ControlRow.tsx
packages/labkit/src/controls/CurveRow.tsx
packages/labkit/src/controls/DraftDialogRow.tsx
packages/labkit/src/controls/MatrixCell.tsx
packages/labkit/src/controls/MatrixEditor.tsx
packages/labkit/src/controls/MatrixHeads.tsx

<!-- done: 11 findings, files read: 8 -->
