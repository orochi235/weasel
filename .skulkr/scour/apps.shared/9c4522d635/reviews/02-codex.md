# Single review pass for `apps.shared`

Snapshot `6d6307fe81b58c1492ed470f0426aefea8d1e915`. Reviewed the 12 files assigned to this area in the regenerated partition.

| Pass | Focus | New | Distinct |
|---:|---|---:|---:|
| 1 | Navigation, build metadata, reload behavior, and shared data helpers | 1 | 1 |

Stopped at the requested one-pass limit.

### 1. The lab switcher links to the wrong machine from a remote dev server

[labs.ts](apps/shared/labs.ts#L7) · Low · Source-traced

The apps' dev servers support browsing from another machine over the LAN. In that setup, the shared lab switcher still builds every development destination with localhost. Opening another lab from the switcher therefore targets the browser's own computer. It can fail to load or open a different copy running on that computer.

No runtime tests were run.
