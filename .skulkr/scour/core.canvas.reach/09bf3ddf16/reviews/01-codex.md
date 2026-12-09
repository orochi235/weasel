# Weasel single-pass review of core.canvas.reach

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`. Scope is the 10 files assigned to this Skulkr area.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Reach queries, copied bounds, and tiled damage | 1 |

## D1. Coarse tiles can keep stale screen-width strokes after an edit

- Where `packages/core/src/canvas/reach/tileDamage.ts:43` (`createSceneTileSources`)
- Severity low
- Scenario At a tile level below 1/16 pixel per world unit, a fixed-pixel stroke extends farther in world space than the damage calculation allows. If the extra reach crosses a tile boundary, changing or deleting the stroke can leave ink in the adjacent cached tile because that tile is outside the reported damage.
- Evidence Static trace. Damage boxes use a fixed 1/16 scale. The plane tile scheme uses power-of-two levels and does not impose that minimum. No rendering probe.

Stopped after the requested single pass.
