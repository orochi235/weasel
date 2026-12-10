# diagram.part4_1 — Codex single pass

Reviewed Weasel main at 8ae91537ceade8d22f17bf42201d4db12559feae. Static review covered reconnect, region reporting, reorder, route commands and writes, router behavior, and row measurement.

## Waypoint removal disagrees with the handle hit area under stretched zoom

Low severity. Source-confirmed in `packages/diagram/src/routeCommands.ts:50`. Waypoint handles declare a screen-pixel radius in `waypointLayer.ts:130`. The removal action's applicability and coordinate fallback convert that radius with horizontal scale and reuse the resulting world distance for both axes. With horizontal scale 4 and vertical scale 1, a double-click three screen pixels vertically from an isolated removable waypoint is inside the default seven-pixel handle but outside the action's 1.75-world-unit check. The action can decline a hit on the visible handle. The action and affordance should agree on the screen-space hit area.
