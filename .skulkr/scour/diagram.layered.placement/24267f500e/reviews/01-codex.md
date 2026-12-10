# diagram.layered_2 — Codex single pass

Reviewed Weasel main at 8ae91537ceade8d22f17bf42201d4db12559feae. Static review of layered rank solving, placement, pin handling, layout passes, and cluster reach.

## An unheld pin remains a physical obstacle but is routed around at its planned slot

`packages/diagram/src/layered/plan.ts:178` discards planned waypoints for chains whose endpoints are displaced pins. The planner still derives other chains' waypoints from the planned rank slots. A pin the planner could not accommodate stays in its authored position and can therefore obstruct another edge's route even though the slot the planner reserved for it is clear. Include unheld pins' actual bounds in final route clearance checks for unrelated edges.
