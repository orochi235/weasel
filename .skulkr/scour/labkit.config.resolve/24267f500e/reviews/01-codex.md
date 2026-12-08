# labkit.config_3 — Codex single pass

Reviewed Weasel main at c1cbb7b3ca6e50574bff36ac5dd65e36e4f22ce3. Static review covered configuration paths and defaults, parameter conversion, section resolution, and condition mapping.

## Restoring a trial can bring back deleted entries in a map preference

Medium severity. Confirmed by source inspection in `packages/labkit/src/config/path.ts` at `fillConfigDefaults` and `packages/labkit/src/state/hydrate.ts`. Hydration recursively fills gaps in every plain record. An `f.map` preference is also a plain record, but an existing stored map is the complete value of that field. When a user deletes a key that appears in the default map, hydration treats that absence as a missing schema value and restores the key. Fill missing schema fields while preserving stored map values whole.
