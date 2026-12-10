# diagram.part1_3 — Codex single pass

Reviewed Weasel main at 8ae91537ceade8d22f17bf42201d4db12559feae. Static review of connector gestures and hit testing, cluster and region data, and placement of container contents.

## Automatic placement can cover already-positioned container members

`packages/diagram/src/dataContainerPlace.ts:106` lays out unpositioned members in rows from the body origin, independently of the positioned members already entered in the output at line 100. A container with both authored and unpositioned members can consequently draw the new members on top of the authored ones. Account for occupied footprints when seeding the unpositioned members.
