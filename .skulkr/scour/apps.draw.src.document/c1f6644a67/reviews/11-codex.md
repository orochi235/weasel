# Single review pass for `apps.draw.src.part1`

> Dealt by skulkr from a review of `apps.draw.src.part1`: the findings below are those in this part's files.

Snapshot `6d6307fe81b58c1492ed470f0426aefea8d1e915`. Scope is the 38 files assigned to this area in the regenerated partition.

| Pass | Focus | New | Distinct |
|---:|---|---:|---:|
| 1 | Document commands, export naming, editor chrome, and persisted state | 1 | 1 |

Stopped at the requested one-pass limit.

### 1. An SVG named `.svg` produces an export with no base filename

[exportPage.ts](apps/draw/src/exportPage.ts#L24) · Low · Source-traced

Draw keeps the filename of an opened SVG. The export name builder checks for an empty name before stripping the SVG suffix. For the valid filename `.svg`, stripping the suffix leaves an empty stem. An all-pages PDF export then requests the filename `.pdf`, which can appear hidden on systems that hide dotfiles. The existing untitled fallback does not cover this case.

No runtime tests were run.
