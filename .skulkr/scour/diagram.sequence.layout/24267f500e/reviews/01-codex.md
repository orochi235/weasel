# diagram.sequence_2 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered column spacing, sequence commits and edit helpers, affordance geometry, layout bounds, and measurement.

## Long participant-box labels extend outside the sequence bounds

Low severity. Confirmed by source inspection in `packages/diagram/src/sequence/layout.ts:78`. The box width comes from its participant heads and fixed padding. The layout centers the measured label in that width, then computes the sequence bounds using the box rectangle alone. A one-participant box with a label substantially wider than its head draws the label beyond the box and can draw it outside the reported sequence width. The label needs to be included in the geometry that reserves space for the box and reports its extent.

## Autonumber badges can extend beyond the sequence bounds

Low severity. Confirmed by source inspection in `packages/diagram/src/sequence/layout.ts:85`. The bounds union considers message text but omits the number badge rectangles supplied by the row layout. The badge diameter grows with the measured number and is centered on the sending end. A rightmost sender with a sufficiently wide number badge can draw beyond the reported sequence width, which matters for fitting or exporting the diagram. The bounds should include the badge geometry.
