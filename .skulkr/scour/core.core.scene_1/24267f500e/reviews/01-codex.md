# Weasel single-pass review of core.core.scene.part1_1

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`. Scope is the 25 files assigned to this Skulkr area.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Derived geometry, dependency tracking, edit passes, and document values | 1 |

## D1. Independent scenes can be mistaken for a derived-path cycle

- Where `packages/core/src/core/scene/derivedPath.ts:61` (`resolveDerivedPath`)
- Severity low
- Scenario A custom derivation in one scene synchronously reads a reference path from another scene. Both derived nodes use the same local ID. The inner read returns null as if it were recursive, even when the reference scene has no dependency back to the caller. The outer scene can therefore draw its fallback or omit the path.
- Evidence Static trace. The resolving set is module-wide and keyed only by node ID, so the guard cannot distinguish those two nodes. No runtime probe.

Stopped after the requested single pass.
