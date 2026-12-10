# Single review pass for `apps.site.demos.platformer`

> Dealt by skulkr from a review of `apps.site.demos.platformer`: the findings below are those in this part's files.

Snapshot `6d6307fe81b58c1492ed470f0426aefea8d1e915`. Scope is the 20 files assigned to this area in the regenerated partition.

| Pass | Focus | New | Distinct |
|---:|---|---:|---:|
| 1 | Input, physics, simulation transitions, and audio lifecycle | 1 | 1 |

Stopped at the requested one-pass limit.

### 1. Audio status can become stale after a late unlock

[usePlatformerAudio.ts](apps/site/demos/platformer/usePlatformerAudio.ts#L89) · Low · Source-traced

If audio is first enabled after the player catches the flagpole, the engine can unlock but the music bed is deliberately never created. The engine's state-change listener only updates the UI when a bed exists. A later suspension can therefore leave the demo reporting “audio on” even though the engine stopped running.

No runtime tests were run.
