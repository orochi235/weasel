# diagram.layered_1 — Codex single pass

Reviewed Weasel main at 8ae91537ceade8d22f17bf42201d4db12559feae. Static review of rank order, cluster spans, edge expansion, pin bands, and level-edge routing.

## Level-edge clearance is checked against box centers instead of the connected ports

`packages/diagram/src/layered/level.ts:117` tests the straight corridor between the rank-axis centers of the endpoint boxes. The edge may use explicitly named ports offset from those centers. A box in the actual port-to-port corridor can therefore be missed, leaving the connection to cross it even though the level-edge router checked for an obstruction. Use the effective endpoint placements when selecting and testing the corridor.
