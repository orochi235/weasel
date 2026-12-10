# diagram.sequence_1 — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered sequence gesture dispatch, participant and box authoring, pointer placement, and step edits.

## Moving a middle participant into a new box can overlap the old box

Medium severity. Source-confirmed in `packages/diagram/src/sequence/author.ts:100`. With participants A, B, and C in one box, adding a second box around B alone keeps B in the middle and leaves A and C as members of the first box. Sequence layout draws each box around the extent of its member heads, so the first box still encloses B and overlaps the new box. The resulting spans should reflect the disjoint memberships.

## Adding a fragment section at index zero inserts it after the first section

Low severity. Source-confirmed in `packages/diagram/src/sequence/authorSteps.ts:207`. The function documents insertion at the specified index. For an alt fragment, passing zero leaves the existing first section in place and inserts the new section at index one because the index is clamped to a minimum of one. The behavior and the documented insertion contract need to agree.
