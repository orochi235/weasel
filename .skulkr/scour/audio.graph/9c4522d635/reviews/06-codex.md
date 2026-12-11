# Single review pass for `audio.graph`

Snapshot `6d6307fe81b58c1492ed470f0426aefea8d1e915`. Scope is the 13 files assigned to this area in the regenerated partition.

| Pass | Focus | New | Distinct |
|---:|---|---:|---:|
| 1 | Graph edits, source lifecycle, and transport recovery | 1 | 1 |

Stopped at the requested one-pass limit.

### 1. Retrying Start after a source failure does nothing

[transport.ts](packages/audio/src/graph/transport.ts#L42) · Low · Source-traced

Start marks the transport as playing before it starts the graph's sources. If a source throws, the error reaches the caller, but the transport still reports that it is playing. A second Start returns immediately, even if the source is ready by then. The caller must stop the graph first, which can interrupt other sources that started successfully.

No runtime tests were run.
