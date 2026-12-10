# diagram.part1_2 — Codex single pass

Reviewed Weasel main at 8ae91537ceade8d22f17bf42201d4db12559feae. Static review of chain and cluster placement, cluster boxes and reordering, and saved-scene migration.

## Cluster migration can replace current data with a legacy value

`packages/diagram/src/clusterUpgrade.ts:23` assigns the old `group` value to `cluster` whenever `group` exists. A saved scene containing both fields loses its explicit current cluster value during loading, including its layout settings. Prefer the current field when both spellings are present and remove the obsolete field.
