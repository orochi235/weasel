## A provisional edit back through the initial value restores an unrelated stored value
- where: packages/labkit/src/controls/panelAuto.ts:96 (draftPinning)
- scenario: An uncontrolled panel has an auto number displaying 10 with a stored value of 2. During one live drag the value reaches 11 and then passes back through 10 before release. The second draft is treated as cancellation and sends 2 to draftConfig, even though the edit is still in progress and the draft callback should receive 10.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/fields.tsx
- size: design
- cause: value equality used as the cancellation signal
- confidence: sure

## A lifted heading control suppresses validation errors
- where: packages/labkit/src/controls/panelHeadings.tsx:33 (liftedControl)
- scenario: A boolean marked .heading() has an entry in ControlPanel's errors prop. It draws in the heading with no validation feedback and is removed from the body, whereas the same setting drawn as a normal row shows the error.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelRows.tsx
- size: function
- cause: lifted control drops row error state
- confidence: sure

## A root section and a sibling group can share the same fold key
- where: packages/labkit/src/controls/panelHeadings.tsx:69 (sectionKey)
- scenario: Add a group keyed advanced and put an unrelated leaf under a root section labeled advanced. Updating collapsed.advanced to fold the section also folds the group because both headings get the same controlled fold key.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelNode.tsx, packages/labkit/src/controls/panelRows.tsx, packages/labkit/src/controls/ControlPanel.tsx
- size: design
- cause: section labels and group paths share a key namespace
- confidence: sure

## A framed section uses only half of a two-column panel
- where: packages/labkit/src/controls/panelRows.tsx:147 (body)
- scenario: In the default pairs layout, put two number fields in a named section. Its PropertyGroup lacks span, so the outer grid gives the frame one column while the frame packs those fields into two columns of its own. The section should occupy the full outer grid width, as a normal framed group does.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: section frame omits the full-width grid prop
- confidence: sure

## A frameless section group ignores the panel's one-up packing
- where: packages/labkit/src/controls/panelNode.tsx:110 (groupRow)
- scenario: Use pack="one-up" and put two ordinary numeric fields inside a group drawn as a section. The Subpanel body places the two fields side by side, although ordinary numbers in this panel should each get a full row.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Properties/Subpanel.tsx, packages/ui/src/components/Properties/Subpanel.css
- size: function
- cause: group drops pack and Subpanel always uses two columns
- confidence: sure

## An outer section label can suppress a grandchild group's own heading
- where: packages/labkit/src/controls/panelNode.tsx:158 (nodeRow)
- scenario: A section named Advanced contains a named group Camera, which contains its own group named Advanced. The inner Advanced group is rendered as a fragment with no heading or reset button because Camera passes the outer section's heading down even after drawing its own heading.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stale enclosing heading carried into nested groups
- confidence: sure

## Hiding the first tab can switch away from a still-visible selected tab
- where: packages/labkit/src/controls/panelRows.tsx:122 (rowsFor)
- scenario: Three adjacent tabs A, B, and C are visible. Select C, then change a setting that hides A while B and C stay visible. The strip remounts under B's key and opens B, losing C's selection even though C still exists.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tab strip identity depends on its first visible tab
- confidence: sure

## Reset can unpin a row whose auto toggle is blocked by a resolver cycle
- where: packages/labkit/src/controls/rowAuto.ts:123 (rowReset)
- scenario: A starts auto and reads B, and B starts pinned and reads A when unpinned. Pin A and unpin B. The panel now detects that auto A would create a cycle and hides its toggle, but resetting A writes AUTO anyway and the next panel render throws.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/labSource.ts, packages/labkit/src/controls/panelAuto.ts
- size: design
- cause: reset bypasses the resolver cycle check
- confidence: sure

## An auto leaf with no resolver can still trigger an unchecked cycle in another leaf
- where: packages/labkit/src/controls/rowAuto.ts:87 (useRowAuto)
- scenario: A is already auto and resolves to B when B has a value. If B is absent, A reads the result of auto C, whose resolver reads A. With A and C initially auto and B pinned, resolution works. Clicking B's auto toggle removes B and closes A → C → A. B itself has no resolver or fallback, so the check is skipped and the next render throws.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cycle check gated on whether the edited leaf computes a value
- confidence: sure

## An unresolved auto encoding receives its decoded default as stored data
- where: packages/labkit/src/controls/rowAuto.ts:21 (autoRowValue)
- scenario: An encoded boolean defaults to false, its encoding reads undefined as off and any present value as on, and its schema starts it auto with no resolver or report. The row sends false to the encoding as though it were a stored value, so it displays on. Clicking Pin also writes false into a field whose canonical off value is undefined.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: default substituted before encoded field reads stored data
- confidence: sure

## Pair eligibility runs a leaf's encoding on fabricated input
- where: packages/labkit/src/controls/panelPaths.ts:49 (pairableAt)
- scenario: A panel has an encoded enum whose reader calls a method on its stored object, and the caller supplies a valid stored object. The row planner calls labField with undefined to check eligibility before it draws the actual field. The reader throws on that artificial input even for an enum with no pair annotation.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/fields.tsx
- size: function
- cause: eligibility probe constructs a live field from dummy values
- confidence: sure

## Pairing changes the sibling data a pinned encoding writes against
- where: packages/labkit/src/controls/rows.tsx:103 (PairedRow)
- scenario: A pinned encoded boolean writes a representation based on a sibling's value. That sibling is auto and resolves to a value different from its stored value. The standalone row sends raw siblings to the encoding, but adding a pair annotation makes the same click encode against the resolved siblings and write different data.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelNode.tsx
- size: function
- cause: paired cells always pass resolved siblings to encodings
- confidence: sure

## Files read

packages/labkit/src/controls/matrixTarget.ts
packages/labkit/src/controls/panelAuto.ts
packages/labkit/src/controls/panelHeadings.tsx
packages/labkit/src/controls/panelNode.tsx
packages/labkit/src/controls/panelPaths.ts
packages/labkit/src/controls/panelRows.tsx
packages/labkit/src/controls/rowAuto.ts
packages/labkit/src/controls/rows.tsx

<!-- done: 12 findings, files read: 8 -->
