## Adjacent single-participant boxes with long labels overlap
- where: packages/diagram/src/sequence/columns.ts:71 (boxLabelNeeds)
- scenario: Give each of two adjacent 80-unit heads its own box with a 300-unit label. Each constraint independently asks for 160 + 40 + 10 + 32 = 242 units between centers. Both boxes are 320 units wide in layout, so their borders and label strips overlap by 78 units. The shared gap needs to account for both expanded boxes.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/layout.ts
- size: function
- cause: each label constraint assumes its neighbor has a head-sized box
- confidence: sure

## The first edit discards a sequence's explicit font
- where: packages/diagram/src/sequence/commit.ts:31 (rebuild)
- scenario: Add the specs for a sequence drawn with the public sequenceSpecs font option set to 24px, then call commitSequence to move a message. The rebuilt text and geometry use the theme font. SequenceDrawOptions exposes no font to pass through even when the caller supplies the original measure.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/specs.ts, packages/diagram/src/sequence/trait.ts
- size: design
- cause: drawing options omit the original font override
- confidence: sure

## Rebuild can transfer selection to a different activation
- where: packages/diagram/src/sequence/commit.ts:41 (rebuild)
- scenario: Select the first of two activation bars, then remove its marks through the sequence edit API. The second bar becomes act:0. Rebuild keeps the old selected ID because it still exists, leaving the second bar selected and exposed to a subsequent Delete. The removed bar's selection should disappear.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/specs.ts
- size: design
- cause: activation IDs follow output order while selection treats them as stable identities
- confidence: sure

## Grips stay axis-aligned at their unrotated offsets when the sequence rotates
- where: packages/diagram/src/sequence/layer.ts:75 (moved)
- scenario: Rotate a group containing a sequence by 90 degrees in a default rigid scene. The visible heads and message ends rotate with their parent. The layer translates their original local rectangles by the world origin, so a press on the displayed end can miss and a press in empty space can start reconnecting it.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/actions.ts, packages/diagram/src/sequence/authorPlace.ts
- size: design
- cause: affordances use the world translation without the world frame
- confidence: sure

## Nested fragments can protrude left of the sequence root
- where: packages/diagram/src/sequence/layout.ts:91 (sequenceLayout)
- scenario: Wrap a wide left-side note on the first participant in two nested fragments. The note starts at x=17 after column spacing, the inner frame starts at x=10, and the outer frame starts at x=-5 after nesting clearance and frame padding. The root still starts at x=0, and width uses only the union's right edge. The root bounds and requested top-left should include the outer frame.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/columns.ts, packages/diagram/src/sequence/rows.ts
- size: function
- cause: layout never accounts for negative left extents
- confidence: sure

## Autonumbering can overlap a message label at a large font size
- where: packages/diagram/src/sequence/columns.ts:41 (needsOf)
- scenario: Lay out a message with a long label between adjacent participants using a 32px font and autonumbering starting at 1000. When the message constraint determines the gap, the centered text starts 30 units from its starting endpoint. The four-digit badge uses a 30px font and has a 39-unit radius under the default measure. Its bounding box intrudes 9 units into the label's horizontal span, and the label and badge occupy overlapping vertical bands.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/rows.ts
- size: function
- cause: the column constraint reserves a fixed allowance for a measured badge
- confidence: sure

## Files read

packages/diagram/src/sequence/columns.ts
packages/diagram/src/sequence/commit.ts
packages/diagram/src/sequence/edit.ts
packages/diagram/src/sequence/fixture.ts
packages/diagram/src/sequence/index.ts
packages/diagram/src/sequence/layer.ts
packages/diagram/src/sequence/layout.ts
packages/diagram/src/sequence/metrics.ts

<!-- done: 6 findings, files read: 8 -->
