# diagram.part3_1 — Codex single pass

Reviewed Weasel main at 8ae91537ceade8d22f17bf42201d4db12559feae. Static review of live layout and route interpolation, async plan lifetime, label placement, and layout actions.

## A delayed layout can apply after connectors or their ports change

`packages/diagram/src/livePlan.ts:18` checks the graph for equal pairs of endpoint node IDs, and the rest of the comparison checks node boxes. An edit can replace a connector or change its named ports while keeping the same endpoints and boxes. The pending-plan callback then accepts the old result, though its routed data refers to the earlier connector identity or ports. Include the layout-relevant edge identities and attributes in the staleness check.
