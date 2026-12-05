# Weasel single-pass review of core.core.layers_2

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`. Scope is the five files assigned to this Skulkr area.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Retained layers, tile scheduling, split bakes, and damage composition | 1 |

## D1. Drawing live through a stale tile can paint translucent content twice

- Where `packages/core/src/core/layers/tileHost.ts:148` (`layerFrame`)
- Severity low
- Scenario During a zoom, a damaged coarse tile is still the stand-in under a finer tile that is fading in. When the coarse tile qualifies for live drawing through its stale area, the host suppresses the coarse texture but still draws the finer quad. It then draws the layer live over the same area. Translucent content shared by the fine tile and the live draw can darken until the transition ends.
- Evidence Static trace. The tile pyramid can emit both draws for the same area. The host filters quads by the stale texture IDs, then clips the live draw to the full stale tile bounds. No rendering probe.

Stopped after the requested single pass.
