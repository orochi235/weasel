# Single review pass for `apps.draw`

Snapshot `6d6307fe81b58c1492ed470f0426aefea8d1e915`. Scope is the 16 files assigned to this area in the regenerated partition.

| Pass | Focus | New | Distinct |
|---:|---|---:|---:|
| 1 | Build and test wiring, schema extraction, and source indexing | 1 | 1 |

Stopped at the requested one-pass limit.

### 1. The source index drops aliases in multiline export lists

[exportInfo.ts](apps/draw/vite-plugin-source-index/exportInfo.ts#L40) · Low · Source-traced

The export list matcher requires both braces on the same line, and the index invokes it on one line at a time. If a named re-export introduces an alias in a multiline list, the alias is skipped. The declaration under its original name cannot supply an entry under the public alias, so the Bundle Inspector can lack that alias's source link.

No runtime tests were run.
