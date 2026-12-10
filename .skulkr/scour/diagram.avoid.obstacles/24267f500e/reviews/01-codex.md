# diagram.avoid_1 — Codex single pass

Reviewed Weasel main at f93b57052d15f2a0fa558948cf98622d4121b6c0. Static review of obstacle avoidance and its incremental update path.

- **A connector can stay on fallback routing after an obstacle edit makes an avoiding route possible.** At `packages/diagram/src/avoid/dirty.ts:108`, previously failed connectors are excluded from unconditional retries. An obstacle edit then selects such a connector only when it changes an endpoint or intersects one of the indexed routes. For a failed connector, those routes provide no record of obstacles that blocked alternative paths away from the fallback line. Removing one of those obstacles can therefore leave the visible connector on its fallback even though a valid route now exists. Invalidate failed routes when an obstacle edit can affect their search region.
