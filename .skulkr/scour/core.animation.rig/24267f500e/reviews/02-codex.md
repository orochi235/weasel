# Weasel single-pass review of core.animation_3

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`. Scope is the 12 files assigned to `core.animation_3`.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Rig binding lifecycle, written pose targets, and animation adapter wrappers | 1 |

## D1. Animation wrappers hide optional adapter methods installed after wrapping

- Where `packages/core/src/animation/wrappers/overlayAdapter.ts:16` (`overlayAdapter`)
- Severity low
- Scenario A host wraps an adapter with `animateOnSetPose` and later installs its optional `previewPoses` method on the backing adapter. Consumers holding the wrapped adapter still see `undefined`, so their writes take the fallback path even after the preview capability is installed. The wrapper promises to forward members outside its overrides to the backing adapter.
- Evidence Static trace. The wrapper creates forwarding properties only for keys present on the adapter or its prototype chain at construction. No runtime probe.

Stopped after the requested single pass.
