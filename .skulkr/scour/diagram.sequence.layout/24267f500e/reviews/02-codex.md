## Two wide neighboring participant boxes can overlap
- where: packages/diagram/src/sequence/columns.ts:70 (boxLabelNeeds)
- scenario: Give A and B separate singleton boxes with labels each measured at 180 units. Each rendered box has a 100-unit half-width, but the shared gap only has to satisfy either box's 100 plus the neighbor's 40-unit head half-width, 10-unit box padding and 32-unit gap. The resulting 182-unit center spacing makes the outlines overlap by 18 units.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shared gap uses the neighbor's head width instead of its expanded box width
- confidence: sure

## Rebuilding can silently switch which activation is selected
- where: packages/diagram/src/sequence/commit.ts:41 (rebuild)
- scenario: Select the second of three sequential activation bars, then commit a sequence edit that removes the first. Activation ids are assigned in output order by participantSpecs. The selected id act:1 now refers to the old third bar, so selection restoration selects a different activation and a subsequent delete can remove its marks.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/specs.ts
- size: design
- cause: selection restored by positional activation id
- confidence: sure

## Clearing an already default participant label records a no-op edit
- where: packages/diagram/src/sequence/edit.ts:179 (setSequenceText)
- scenario: Clear the displayed label of a participant whose label already defaults to its id. The setter returns newly allocated data with exactly the same participant fields, so foldSequenceText treats it as a change and rebuilds the same diagram under an undo entry. The edit helpers promise to return the original data for a no-op.
- evidence: read
- severity: low
- fix:
- size: line
- cause: equality check precedes input normalization
- confidence: sure

## Rotated diagrams leave their grab regions at unrotated coordinates
- where: packages/diagram/src/sequence/layer.ts:75 (moved)
- scenario: Rotate a group containing a sequence by 90 degrees. The scene rotates the drawn children, but placedSequences retains only the root's translation and regionsOf uses it for heads, notes, and both message ends. Clicking a drawn head away from the root misses its grab region, while clicking its untranslated local offset from the world origin can grab it in empty space.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/actions.ts, packages/diagram/src/sequence/authorDrags.ts
- size: design
- cause: hit regions and gesture coordinates use a translation-only frame
- confidence: sure

## Nested fragments can protrude past the diagram's declared left edge
- where: packages/diagram/src/sequence/layout.ts:86 (sequenceLayout)
- scenario: Draw a fragment containing another fragment whose message touches the first participant. The first head starts at x=12, the inner fragment starts at x=5, and the outer fragment starts at x=-10 after the nesting allowance and its own padding. The union detects that negative edge, but the returned width uses only the union's right edge and the placements keep their negative coordinates. The generated root begins at x=0 and misses the left part of the outer frame.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: measured left overflow is never normalized into the layout frame
- confidence: sure

## Deeply nested activation bars can extend beyond the diagram's right edge
- where: packages/diagram/src/sequence/layout.ts:86 (sequenceLayout)
- scenario: Draw a participant with a default 80-unit head and 12 nested activate marks, as can arise in a recursive trace. The innermost activation reaches 60 units past the lifeline, while the layout ends 52 units past it including the nominal margin. Activations are absent from the bounds union, so that visible bar lies partly outside the root.
- evidence: read
- severity: low
- fix:
- size: function
- cause: activation boxes omitted from bounds
- confidence: sure

## A press on a message number can miss the message
- where: packages/diagram/src/sequence/layer.ts:78 (messageReach)
- scenario: Enable autonumber and click near the top of the first badge on an unlabeled message. Even the minimum 16-unit badge extends 8 units above its line, while the row hit region extends only 6 and the end handle only 7. The badge and its text take no presses themselves, leaving part of the visible message ungrabbable.
- evidence: read
- severity: low
- fix:
- size: function
- cause: number badge omitted from message hit geometry
- confidence: sure

## Autonumber badges can overlap self-message labels
- where: packages/diagram/src/sequence/columns.ts:41 (needsOf)
- scenario: Enable autonumber and add a labeled self-message at number 100. Its badge is centered on the line start, while its label always starts 5 units to the right and ends 3 units above the line. The badge reaches into the label, and the extra column spacing cannot separate them because both offsets are relative to the same line start.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/rows.ts
- size: function
- cause: numbering reserves intercolumn room without adjusting self-message label placement
- confidence: sure

## Sequence measurement treats Unicode line separators as inline characters
- where: packages/diagram/src/sequence/metrics.ts:67 (seqMeasure)
- scenario: Supply a message label with two lines separated by U+2028, as in text copied from a rich-text soft line break. The text renderer treats it as a mandatory line break, but sequence measurement sizes the row for one line and measures both lines together for the width. The rendered label needs two lines of vertical space and the row reserves only one.
- evidence: read
- severity: low
- fix:
- size: line
- cause: line splitting differs from text layout
- confidence: sure

## Editing a sequence can discard its custom font
- where: packages/diagram/src/sequence/commit.ts:32 (rebuild)
- scenario: Insert a sequence using sequenceSpecs with an explicit 24px font, then use commitSequence to rename a participant. Rebuild switches every label to the theme font and changes the layout accordingly. SequenceDrawOptions cannot carry the original font override and the root's sequence data does not retain it.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/specs.ts, packages/diagram/src/sequence/trait.ts
- size: design
- cause: rebuild drops the initial font override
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

<!-- done: 10 findings, files read: 8 -->
